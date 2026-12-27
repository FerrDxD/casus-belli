import { api, setUnauthorizedHandler, type AuthUser } from './api.js';
import {
  clearToken,
  ensureGuestSessionId,
  getToken,
  setToken,
} from './authStorage.js';

export type AuthStatus = 'loading' | 'guest' | 'user';
export type AuthModalMode = 'login' | 'register';
export type AuthGateReason = 'progress' | 'save' | 'pvp';

export interface RegisterPayload {
  email: string;
  displayName: string;
  password: string;
  kingdomName?: string;
}

// Contextual copy shown inside the auth modal when it was opened by a gate.
export const AUTH_GATE_COPY: Record<AuthGateReason, { title: string; body: string }> = {
  progress: {
    title: 'Simpan Progres Kampanye',
    body: 'Kamu bermain sebagai tamu, jadi progres penaklukan belum tersimpan di akun. Masuk atau daftar untuk menyimpannya di perangkat ini dan melanjutkannya nanti.',
  },
  save: {
    title: 'Simpan Pencapaianmu',
    body: 'Kamu bermain sebagai tamu. Masuk atau daftar agar progres kampanye dan identitas kerajaanmu tersimpan.',
  },
  pvp: {
    title: 'Bermain PvP',
    body: 'Mode PvP melawan pemain lain membutuhkan akun. Masuk atau daftar untuk melanjutkan.',
  },
};

// ── Svelte 5: class-based shared auth state ───────────────────────
class AuthStore {
  status = $state<AuthStatus>('loading');
  user = $state<AuthUser | null>(null);
  guestSessionId = $state<string>('');

  // Auth modal UI state. Kept here so any route can open the modal with a
  // reason without prop-drilling through the page tree.
  modalOpen = $state(false);
  modalMode = $state<AuthModalMode>('login');
  modalReason = $state<AuthGateReason | null>(null);

  // Short status message shown by the account chip (login/logout/expiry).
  flash = $state('');
  private flashTimer: ReturnType<typeof setTimeout> | null = null;

  get isAuthenticated() {
    return this.status === 'user' && this.user !== null;
  }

  // Resolve identity on app start. Guest-first: a guest session id always
  // exists, and a stored token is validated against the backend. Network
  // failures fall back to guest without destroying the stored token.
  async bootstrap() {
    this.guestSessionId = ensureGuestSessionId();
    const token = getToken();

    try {
      const status = await api.authStatus();
      if (status.authenticated && status.type === 'user' && token) {
        try {
          const { user } = await api.authMe();
          this.user = user;
          this.status = 'user';
          return;
        } catch {
          // Token looked valid to /status but /me rejected it; drop it.
          clearToken();
        }
      } else if (token) {
        clearToken();
      }
    } catch {
      // Backend unreachable (or DB down): keep playing as guest.
    }

    if (this.status !== 'user') {
      this.user = null;
      this.status = 'guest';
    }
  }

  async login(email: string, password: string) {
    const res = await api.login({
      email,
      password,
      upgradeFromGuest: this.guestSessionId || undefined,
    });
    setToken(res.token);
    this.user = res.user;
    this.status = 'user';
    this.closeAuth();
    this.showFlash(`Selamat datang kembali, ${res.user.displayName}!`);
    return res.user;
  }

  async register(payload: RegisterPayload) {
    const res = await api.register({
      ...payload,
      upgradeFromGuest: this.guestSessionId || undefined,
    });
    setToken(res.token);
    this.user = res.user;
    this.status = 'user';
    this.closeAuth();
    this.showFlash(`Akun dibuat. Selamat datang, ${res.user.displayName}!`);
    return res.user;
  }

  logout() {
    clearToken();
    this.user = null;
    this.status = 'guest';
    this.guestSessionId = ensureGuestSessionId();
    this.showFlash('Kamu keluar dari akun dan bermain sebagai tamu.');
  }

  // ── Auth modal helpers ──────────────────────────────────────────
  openAuth(mode: AuthModalMode = 'login', reason: AuthGateReason | null = null) {
    this.modalMode = mode;
    this.modalReason = reason;
    this.modalOpen = true;
  }

  closeAuth() {
    this.modalOpen = false;
  }

  // Gate helper: returns true when authenticated, otherwise opens the modal
  // with contextual copy and returns false.
  requireAuth(reason: AuthGateReason, mode: AuthModalMode = 'login'): boolean {
    if (this.isAuthenticated) return true;
    this.openAuth(mode, reason);
    return false;
  }

  showFlash(message: string, durationMs = 4000) {
    this.flash = message;
    if (this.flashTimer) clearTimeout(this.flashTimer);
    this.flashTimer = setTimeout(() => {
      this.flash = '';
      this.flashTimer = null;
    }, durationMs);
  }

  // Called by the API client when a stored token is rejected (expired or
  // invalid) so the player degrades to guest instead of staying stuck.
  handleUnauthorized() {
    if (this.status !== 'user' && !getToken()) return;
    clearToken();
    this.user = null;
    this.status = 'guest';
    this.guestSessionId = ensureGuestSessionId();
    this.showFlash('Sesi berakhir. Kamu kembali bermain sebagai tamu.');
  }
}

export const auth = new AuthStore();

// Any 401 from a non-auth endpoint drops the stale token and falls back to guest.
setUnauthorizedHandler(() => auth.handleUnauthorized());
