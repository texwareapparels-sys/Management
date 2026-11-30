import { useEffect, useState } from 'react';

const ADMIN_SESSION_KEY = 'texware_admin_session';
const ADMIN_AUTH_EVENT = 'texware_admin_auth_changed';

export function isAdminSessionStored(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const fromLocal = window.localStorage.getItem(ADMIN_SESSION_KEY) === 'true';
    const fromSession = window.sessionStorage.getItem(ADMIN_SESSION_KEY) === 'true';
    if (!fromLocal && fromSession) {
      window.localStorage.setItem(ADMIN_SESSION_KEY, 'true');
    }
    return fromLocal || fromSession;
  } catch {
    return false;
  }
}

export function persistAdminSession(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ADMIN_SESSION_KEY, 'true');
  } catch {}
  try {
    window.sessionStorage.setItem(ADMIN_SESSION_KEY, 'true');
  } catch {}
  try {
    window.dispatchEvent(new Event(ADMIN_AUTH_EVENT));
  } catch {}
}

export function clearAdminSession(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(ADMIN_SESSION_KEY);
  } catch {}
  try {
    window.sessionStorage.removeItem(ADMIN_SESSION_KEY);
  } catch {}
  try {
    window.dispatchEvent(new Event(ADMIN_AUTH_EVENT));
  } catch {}
}

export function useAdminSessionActive(): boolean {
  const [active, setActive] = useState<boolean>(() => isAdminSessionStored());

  useEffect(() => {
    const sync = () => setActive(isAdminSessionStored());
    window.addEventListener(ADMIN_AUTH_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(ADMIN_AUTH_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  return active;
}
