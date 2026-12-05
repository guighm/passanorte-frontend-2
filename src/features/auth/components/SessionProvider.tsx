"use client";
import { createContext, useContext, useEffect, useSyncExternalStore, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { getSession, serverSession, subscribeSession, refreshSession, sessionGeneration, getSessionStatus, serverSessionStatus, restoreSession, listenForSessionChanges, getPersistenceWarning, serverPersistenceWarning } from '@/features/auth/session';
import type { PanelSession } from '@/features/auth/types';
const SessionContext = createContext<PanelSession | null>(null);
export const useSessionStatus = () => useSyncExternalStore(subscribeSession, getSessionStatus, serverSessionStatus);
export const usePersistenceWarning = () => useSyncExternalStore(subscribeSession, getPersistenceWarning, serverPersistenceWarning);
export const useSession = () => useContext(SessionContext);
export default function SessionProvider({ children }: {children: ReactNode}) {
  const session = useSyncExternalStore(subscribeSession, getSession, serverSession);
  const queryClient = useQueryClient();
  useEffect(() => {
    let generation = sessionGeneration();
    return subscribeSession(() => {
      if (generation !== sessionGeneration()) {
        generation = sessionGeneration();
        void queryClient.cancelQueries(); queryClient.clear();
      }
    });
  }, [queryClient]);
  useEffect(() => {
    const stop = listenForSessionChanges();
    void restoreSession();
    return stop;
  }, []);
  useEffect(() => {
    if (!session) return;
    const renew = () => { if (document.visibilityState === 'visible' && navigator.onLine) void refreshSession().catch(() => {}); };
    const timer = window.setTimeout(renew, Math.max(1000, session.expiresAt - Date.now() - 30000));
    const resume = () => { if (session.expiresAt - Date.now() < 30000) renew(); };
    document.addEventListener('visibilitychange', resume);
    window.addEventListener('online', resume);
    return () => { clearTimeout(timer); document.removeEventListener('visibilitychange', resume); window.removeEventListener('online', resume); };
  }, [session]);
  return <SessionContext.Provider value={session}>{children}</SessionContext.Provider>;
}
