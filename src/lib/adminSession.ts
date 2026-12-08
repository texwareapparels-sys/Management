import { useEffect, useState } from 'react';

const ADMIN_SESSION_KEY = 'texware_admin_session_active';
const LEGACY_ADMIN_SESSION_KEY = 'texware_admin_session';
const ADMIN_AUTH_EVENT = 'texware_admin_auth_changed';

let memoryAdminSessionActive = false;

export function isAdminSessionStored(): boolean {
  if (memoryAdminSessionActive) return true;
  if (typeof window === 'undefined') return false;
  try {
    // Clear legacy persistent localStorage flag so closed/new visits always enforce password login
    if (window.localStorage.getItem(LEGACY_ADMIN_SESSION_KEY) !== null) {
      window.localStorage.removeItem(LEGACY_ADMIN_SESSION_KEY);
    }
  } catch {}
  try {
    const active = window.sessionStorage.getItem(ADMIN_SESSION_KEY) === 'true';
    if (active) {
      memoryAdminSessionActive = true;
    }
    return active;
  } catch {
    return memoryAdminSessionActive;
  }
}

export function persistAdminSession(): void {
  memoryAdminSessionActive = true;
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(LEGACY_ADMIN_SESSION_KEY);
  } catch {}
  try {
    window.sessionStorage.setItem(ADMIN_SESSION_KEY, 'true');
  } catch {}
  try {
    window.dispatchEvent(new Event(ADMIN_AUTH_EVENT));
  } catch {}
}

export function clearAdminSession(): void {
  memoryAdminSessionActive = false;
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(LEGACY_ADMIN_SESSION_KEY);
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
