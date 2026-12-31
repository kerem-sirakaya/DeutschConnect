import { LiveProvider } from './LiveContext.jsx';
import { createContext, useContext } from 'react';
import { useChatInbox, useChatStatus } from './useChat.js';
import { isStaffRole } from '../lib/chat.js';

const Community = createContext(null);
export const useCommunity = () => useContext(Community);

export function CommunityProvider({ children }) {
  const status = useChatStatus();
  return (
    <LiveProvider installed={status.status === 'ready'}>
      <CommunityState status={status}>{children}</CommunityState>
    </LiveProvider>
  );
}

function CommunityState({ status, children }) {
  const enabled = status.status === 'ready' && (status.data.enabled || isStaffRole(status.data.role));
  const inbox = useChatInbox(enabled);
  const unreadThreads = inbox ? [...inbox.values()].filter(row => row.hasUnread).length : 0;
  return <Community.Provider value={{ status, enabled, inbox, unreadThreads }}>{children}</Community.Provider>;
}
