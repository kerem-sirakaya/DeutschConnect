import { useChatUpdates } from './LiveContext.jsx';
import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabaseClient.js';
import { useAppState } from './AppStateContext.jsx';
import { useRemote } from './useRemote.js';
import { canMarkRead, chatErrorKey, chatTarget, markReadOutcome } from '../lib/chat.js';
import {
  fetchBlocks,
  fetchChatStatus,
  fetchConversation,
  fetchConversations,
  fetchInboxState,
  fetchRequests,
  fetchRoom,
  fetchRoomMembers,
  fetchRooms,
  loadMessages,
  markRead,
} from '../lib/chatApi.js';

/**
 * Hooks für den Chatroom (Migration 014).
 * Ergebnis wie useRemote: { status, data, errorKey, reload, refreshing }
 *   status: 'guest' (nicht angemeldet) | 'loading' | 'ready' | 'error' | 'notInstalled'
 * errorKey 'chat.errors.disabled' = Chat ist (noch) ausgeschaltet.
 */
const useChatRemote = (load, deps) => useRemote(load, () => null, deps, chatErrorKey);

export function useChatStatus() {
  const { user } = useAppState();
  const result = useChatRemote(fetchChatStatus, [user.id]);
  // The channel cannot reconnect by itself when the initial capability check failed.
  useEffect(() => {
    if (result.status !== 'error') return;
    const retry = () => { if (!document.hidden && navigator.onLine) result.reload(); };
    window.addEventListener('online', retry);
    document.addEventListener('visibilitychange', retry);
    return () => {
      window.removeEventListener('online', retry);
      document.removeEventListener('visibilitychange', retry);
    };
  }, [result.status, result.reload]);
  return result;
}

/**
 * live = true: bei neuer Nachricht / Beitritt neu laden, damit die Zeit der
 * letzten Nachricht aktuell bleibt. Signale gibt es nur für Zeilen, die man laut RLS lesen darf;
 * geladen wird wie immer über chat_list_rooms().
 */
export function useChatRooms({ live = false } = {}) {
  const { user, mode } = useAppState();
  const rooms = useChatRemote(fetchRooms, [user.id]);
  useChatUpdates(rooms.reload, live && mode === 'account');
  return rooms;
}

export function useChatRoom(roomId) {
  const { user, mode } = useAppState();
  const detail = useChatRemote((client) => fetchRoom(client, roomId), [user.id, roomId]);
  // Nachrichten/Mitglieder erst laden, wenn der Raum bekannt ist. Darf die Person nicht lesen
  // (kein Mitglied), meldet die Datenbank DC042 → die Seite bietet „Beitreten“ an.
  const ready = detail.status === 'ready' && Boolean(detail.data);
  const membership = detail.data?.isMember === true;
  const { loaded, messages } = useThread(user.id, { roomId }, ready, membership);
  const markDisplayed = useReadTracking(chatTarget(roomId), loaded);
  const members = useChatRemote(
    (client) => (ready ? fetchRoomMembers(client, roomId) : Promise.resolve([])),
    [user.id, roomId, ready, membership],
  );
  const live = useChatUpdates(() => {
      detail.reload();
      loaded.reload();
      members.reload();
    },
    mode === 'account' && Boolean(roomId),
  );
  return { detail, messages, members, live, markDisplayed };
}

export function useChatConversations(enabled = true, { includeRequests = true } = {}) {
  const { user, mode } = useAppState();
  const conversations = useChatRemote(enabled ? fetchConversations : async () => [], [user.id, enabled]);
  const requests = useChatRemote(enabled && includeRequests ? fetchRequests : async () => [], [user.id, enabled, includeRequests]);
  useChatUpdates(() => {
      conversations.reload();
      if (includeRequests) requests.reload();
    },
    enabled && mode === 'account',
  );
  return { conversations, requests };
}

export function useChatConversation(conversationId) {
  const { user, mode } = useAppState();
  const detail = useChatRemote((client) => fetchConversation(client, conversationId), [user.id, conversationId]);
  const { loaded, messages } = useThread(user.id, { conversationId }, detail.status === 'ready');
  const markDisplayed = useReadTracking(chatTarget(null, conversationId), loaded);
  const live = useChatUpdates(() => {
      detail.reload();
      loaded.reload();
    },
    mode === 'account' && Boolean(conversationId),
  );
  return { detail, messages, live, markDisplayed };
}

export function useChatBlocks() {
  const { user } = useAppState();
  return useChatRemote(fetchBlocks, [user.id]);
}

// ---------- Lesestand (Migration 020) ----------

/** Ergebnis von loadMessages → wie bisher: messages.data ist die Liste der Nachrichten. */
function useThread(account, params, ready, membership) {
  const target = chatTarget(params.roomId, params.conversationId);
  const pages = useRef({ target, count: 1 });
  useEffect(() => { pages.current = { target, count: 1 }; }, [target, account, membership]);
  const loaded = useChatRemote(async client => {
    if (!ready) return { target, messages: [], readToken: null };
    // Refresh the visible window through the same authorization checks, including old pages.
    const count = pages.current.target === target ? pages.current.count : 1;
    const result = await loadMessages(client, params);
    let batch = result.messages;
    for (let i = 1; i < count && batch.length === 100; i++) {
      const older = await loadMessages(client, { ...params, before: batch[0] });
      batch = older.messages;
      result.messages = batch.concat(result.messages);
    }
    return { ...result, more: batch.length === 100 && Boolean(result.readToken) };
  }, [account, target, ready, membership]);
  const history = {
    more: loaded.data?.more,
    busy: loaded.refreshing,
    load() {
      if (loaded.refreshing) return;
      pages.current.count++;
      loaded.reload();
    },
  };
  return { loaded, messages: { ...loaded, history, data: loaded.data?.messages ?? [] } };
}

// Seiten melden „Lesestand geändert“ → offene Übersichten laden chat_inbox_state neu.
const inboxListeners = new Set();
export const notifyInboxChanged = () => inboxListeners.forEach((fn) => fn());

/**
 * Lesestand für einen offenen Raum / ein offenes Gespräch.
 * Gibt markDisplayed() zurück: die Nachrichtenliste ruft es auf, NACHDEM sie die geladenen
 * Nachrichten angezeigt hat. Erst dann – und nur, wenn
 *   – das Token zu GENAU diesem Raum/Gespräch gehört (keine veraltete Antwort nach schnellem Wechsel),
 *   – der Tab sichtbar ist (sonst sobald er wieder sichtbar wird),
 *   – das Token noch nicht versucht wurde,
 * wird chat_mark_read(token) aufgerufen. Danach: Übersicht neu laden.
 * Abgelaufenes Token (DC061): einmal neu laden → neues Token. Andere Fehler: still ignorieren.
 */
function useReadTracking(target, loaded) {
  const result = loaded.status === 'ready' ? loaded.data : null;
  const [attemptedTokens] = useState(() => new Set());
  const targetRef = useRef(target);
  targetRef.current = target;
  const reloadRef = useRef(loaded.reload);
  reloadRef.current = loaded.reload;
  const pending = useRef(null);

  // Seite verlassen oder Ziel gewechselt: wartendes Markieren (unsichtbarer Tab) verwerfen
  useEffect(() => () => {
    if (pending.current) document.removeEventListener('visibilitychange', pending.current);
    pending.current = null;
  }, [target]);

  return useCallback(() => {
    if (!supabase || !result?.readToken) return;
    const attempt = () => {
      const visible = document.visibilityState === 'visible';
      if (!canMarkRead({ result, currentTarget: targetRef.current, visible, attempted: attemptedTokens })) return false;
      attemptedTokens.clear();
      attemptedTokens.add(result.readToken);
      markRead(supabase, result.readToken)
        .then(() => notifyInboxChanged())
        .catch((error) => {
          if (markReadOutcome(error) === 'reload' && targetRef.current === result.target) reloadRef.current();
        });
      return true;
    };
    if (attempt() || document.visibilityState === 'visible') return;
    // Tab im Hintergrund: erst markieren, wenn er wieder sichtbar ist
    if (pending.current) document.removeEventListener('visibilitychange', pending.current);
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      document.removeEventListener('visibilitychange', onVisible);
      pending.current = null;
      attempt();
    };
    pending.current = onVisible;
    document.addEventListener('visibilitychange', onVisible);
  }, [result]);
}

/**
 * Übersicht (chat_inbox_state): Map target → Vorschau + ungelesen; null = nicht verfügbar
 * (020 fehlt oder Fehler – dann zeigt die Übersicht alles wie bisher, nur ohne Punkte).
 * Lädt neu bei neuen Nachrichten (Realtime + Sicherheitsnetz) und wenn eine Seite gelesen markiert.
 * Markiert selbst NIE etwas als gelesen.
 */
export function useChatInbox(enabled = true) {
  const { user, mode } = useAppState();
  const inbox = useChatRemote((client) => enabled ? fetchInboxState(client).catch(() => null) : Promise.resolve(null), [user.id, enabled]);
  const { reload } = inbox;
  useEffect(() => {
    inboxListeners.add(reload);
    return () => inboxListeners.delete(reload);
  }, [reload]);
  useChatUpdates(reload, mode === 'account' && enabled, true);
  return inbox.status === 'ready' ? inbox.data : null;
}
