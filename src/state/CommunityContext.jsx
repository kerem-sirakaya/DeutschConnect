import { createContext, useContext } from 'react';
import { useChatInbox, useChatStatus } from './useChat.js';
import { isStaffRole } from '../lib/chat.js';

const Community = createContext(null);
export const useCommunity = () => useContext(Community);

export function CommunityProvider({ children }) {
  const status = useChatStatus();
  const enabled = status.status === 'ready' && (status.data.enabled || isStaffRole(status.data.role));
  const inbox = useChatInbox(enabled);
  return <Community.Provider value={{ status, enabled, inbox }}>{children}</Community.Provider>;
}
