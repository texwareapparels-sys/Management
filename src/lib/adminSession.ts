import { useEffect, useState } from 'react';

const ADMIN_SESSION_KEY = 'texware_admin_session_active';
const LEGACY_ADMIN_SESSION_KEY = 'texware_admin_session';
const ADMIN_AUTH_EVENT = 'texware_admin_auth_changed';

// Strictly in-memory only: refreshing, closing, reopening, or leaving the page always requires re-login
let memoryAdminSessionActive = false;

function purgeStoredAdminSessionFlags(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(LEGACY_ADMIN_SESSION_KEY);
  } catch {}
  try {
    window.sessionStorage.removeItem(ADMIN_SESSION_KEY);
  } catch {}
}

purgeStoredAdminSessionFlags();

export function isAdminSessionStored(): boolean {
  purgeStoredAdminSessionFlags();
  return memoryAdminSessionActive;
}

export function persistAdminSession(): void {
  memoryAdminSessionActive = true;
  purgeStoredAdminSessionFlags();
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(new Event(ADMIN_AUTH_EVENT));
  } catch {}
}

export function clearAdminSession(): void {
  const wasActive = memoryAdminSessionActive;
  memoryAdminSessionActive = false;
  purgeStoredAdminSessionFlags();
  if (typeof window === 'undefined' || !wasActive) return;
  try {
    window.dispatchEvent(new Event(ADMIN_AUTH_EVENT));
  } catch {}
}

export function useAdminSessionActive(): boolean {
  const [active, setActive] = useState<boolean>(() => isAdminSessionStored());

  useEffect(() => {
    const sync = () => setActive(isAdminSessionStored());
    const clearOnExit = () => clearAdminSession();
    window.addEventListener(ADMIN_AUTH_EVENT, sync);
    window.addEventListener('storage', sync);
    window.addEventListener('pagehide', clearOnExit);
    window.addEventListener('beforeunload', clearOnExit);
    return () => {
      window.removeEventListener(ADMIN_AUTH_EVENT, sync);
      window.removeEventListener('storage', sync);
      window.removeEventListener('pagehide', clearOnExit);
      window.removeEventListener('beforeunload', clearOnExit);
    };
  }, []);

  return active;
}
