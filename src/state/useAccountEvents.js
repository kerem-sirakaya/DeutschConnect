import { useCallback, useState } from 'react';
import { useAccountLoad } from './useAccountLoad.js';
import { supabase } from '../lib/supabaseClient.js';
import { fetchEventsState, fetchMyRegistrations, registrationErrorKey, saveRegistration } from '../lib/eventsApi.js';

const loadEvents = (userId) => fetchEventsState(supabase, userId);

/**
 * Lädt für ein angemeldetes Konto die ECHTEN Events und die EIGENEN Anmeldungen.
 * Wird nur von AppStateContext benutzt. Für abgemeldete Besucher (userId = null)
 * passiert hier nichts – Gäste sehen keine Events.
 *
 * status: 'idle' | 'loading' | 'error' | 'ready'
 * Bei einem Fehler gibt es KEINEN Rückfall auf erfundene Events.
 */
export function useAccountEvents(userId) {
  const { result, setResult, status, reload } = useAccountLoad(userId, loadEvents);
  const [pending, setPending] = useState({}); // { [eventId]: true } während des Speicherns
  const [saveError, setSaveError] = useState(null); // { eventId, key }

  /** next: 'registered' | 'interested' | null (= entfernen) */
  const setRegistration = useCallback(
    async (eventId, next) => {
      if (status !== 'ready' || pending[eventId]) return false;
      const current = result.userId === userId ? result.registrations[eventId] ?? null : null;
      setSaveError(null);
      setPending((p) => ({ ...p, [eventId]: true }));
      const { error } = await saveRegistration(supabase, { userId, eventId, current, next });
      if (error) setSaveError({ eventId, key: registrationErrorKey(error) });
      // Immer den echten Stand aus der Datenbank neu laden (keine Annahmen).
      try {
        const registrations = await fetchMyRegistrations(supabase, userId);
        setResult((prev) => (prev.userId === userId ? { ...prev, registrations } : prev));
      } catch (reloadError) {
        if (!error) setSaveError({ eventId, key: registrationErrorKey(reloadError) });
      }
      setPending((p) => {
        const copy = { ...p };
        delete copy[eventId];
        return copy;
      });
      // true = von der Datenbank bestätigt gespeichert (für Erfolgsmeldungen)
      return !error;
    },
    [status, userId, pending, result],
  );

  return {
    status,
    events: status === 'ready' ? result.events : [],
    registrations: status === 'ready' ? result.registrations : {},
    error: status === 'error' ? result.error : null,
    pending,
    saveError,
    reload,
    setRegistration,
  };
}
