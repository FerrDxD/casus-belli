// Persistence helpers for auth credentials.
// Kept separate from both api.ts and auth.svelte.ts so the API client can read
// the current identity without importing the reactive store (no cycles).

const TOKEN_KEY = 'cb_auth_token';
const GUEST_KEY = 'cb_guest_session';

function safeGet(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Storage can be unavailable (private mode, quota); auth degrades to
    // per-tab memory via the store state.
  }
}

function safeRemove(key: string) {
  try {
    localStorage.removeItem(key);
  } catch {
    // ignore
  }
}

export function getToken(): string | null {
  return safeGet(TOKEN_KEY);
}

export function setToken(token: string) {
  safeSet(TOKEN_KEY, token);
}

export function clearToken() {
  safeRemove(TOKEN_KEY);
}

export function getGuestSessionId(): string | null {
  return safeGet(GUEST_KEY);
}

export function setGuestSessionId(id: string) {
  safeSet(GUEST_KEY, id);
}

function randomId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `guest-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

// Returns the existing guest id or creates and persists a new one.
export function ensureGuestSessionId(): string {
  const existing = getGuestSessionId();
  if (existing) return existing;
  const id = randomId();
  setGuestSessionId(id);
  return id;
}
