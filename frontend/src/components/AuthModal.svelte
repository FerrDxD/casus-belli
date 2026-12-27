<script lang="ts">
  import { tick } from 'svelte';
  import {
    AUTH_GATE_COPY,
    auth,
    type AuthModalMode,
  } from '../lib/auth.svelte.js';

  let email = $state('');
  let password = $state('');
  let displayName = $state('');
  let kingdomName = $state('');
  let showPassword = $state(false);
  let submitting = $state(false);
  let error = $state('');

  let dialogEl = $state<HTMLDivElement | null>(null);
  let emailInput = $state<HTMLInputElement | null>(null);
  let previouslyFocused: HTMLElement | null = null;

  const mode = $derived(auth.modalMode);
  const isRegister = $derived(mode === 'register');
  const reasonCopy = $derived(
    auth.modalReason ? AUTH_GATE_COPY[auth.modalReason] : null
  );

  // Reset the form each time the modal opens and restore focus when it closes.
  $effect(() => {
    if (auth.modalOpen) {
      email = '';
      password = '';
      displayName = '';
      kingdomName = '';
      showPassword = false;
      submitting = false;
      error = '';
      previouslyFocused =
        typeof document !== 'undefined'
          ? (document.activeElement as HTMLElement | null)
          : null;
      void tick().then(() => emailInput?.focus());
    } else if (previouslyFocused) {
      previouslyFocused.focus?.();
      previouslyFocused = null;
    }
  });

  // Lock background scroll while the dialog is open.
  $effect(() => {
    if (!auth.modalOpen || typeof document === 'undefined') return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  });

  function switchMode(next: AuthModalMode) {
    if (auth.modalMode === next || submitting) return;
    auth.modalMode = next;
    error = '';
    void tick().then(() => emailInput?.focus());
  }

  function closeFromBackdrop() {
    if (!submitting) auth.closeAuth();
  }

  function validate(): string {
    const mail = email.trim();
    if (!mail) return 'Email wajib diisi.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) return 'Format email tidak valid.';
    if (!password) return 'Password wajib diisi.';
    if (isRegister) {
      if (!displayName.trim()) return 'Nama panggilan wajib diisi.';
      if (password.length < 8) return 'Password minimal 8 karakter.';
      if (kingdomName.trim().length > 40) return 'Nama kerajaan maksimal 40 karakter.';
    }
    return '';
  }

  function friendlyError(err: unknown): string {
    const message = err instanceof Error ? err.message : '';
    if (!message || /failed to fetch|networkerror|load failed/i.test(message)) {
      return 'Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.';
    }
    return message;
  }

  async function handleSubmit(event: SubmitEvent) {
    event.preventDefault();
    if (submitting) return;

    const validationError = validate();
    if (validationError) {
      error = validationError;
      return;
    }

    error = '';
    submitting = true;
    try {
      if (isRegister) {
        await auth.register({
          email: email.trim(),
          password,
          displayName: displayName.trim(),
          kingdomName: kingdomName.trim() || undefined,
        });
      } else {
        await auth.login(email.trim(), password);
      }
      // The store closes the modal on success; the open-effect resets state.
    } catch (err) {
      error = friendlyError(err);
      submitting = false;
    }
  }

  function handleKeydown(event: KeyboardEvent) {
    if (!auth.modalOpen) return;

    if (event.key === 'Escape') {
      event.preventDefault();
      if (!submitting) auth.closeAuth();
      return;
    }

    // Simple focus trap so Tab never leaves the dialog.
    if (event.key !== 'Tab' || !dialogEl) return;
    const focusable = Array.from(
      dialogEl.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'
      )
    ).filter((el) => el.offsetParent !== null);
    if (focusable.length === 0) return;

    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const active = document.activeElement as HTMLElement | null;

    if (event.shiftKey) {
      if (active === first || !dialogEl.contains(active)) {
        event.preventDefault();
        last.focus();
      }
    } else if (active === last || !dialogEl.contains(active)) {
      event.preventDefault();
      first.focus();
    }
  }
</script>

<svelte:window onkeydown={handleKeydown} />

{#if auth.modalOpen}
  <div class="auth-overlay">
    <button
      type="button"
      class="auth-backdrop"
      aria-label="Tutup dialog"
      tabindex="-1"
      onclick={closeFromBackdrop}
    ></button>

    <div
      class="auth-dialog"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-title"
      bind:this={dialogEl}
    >
      <button
        type="button"
        class="auth-close"
        aria-label="Tutup dialog"
        onclick={() => auth.closeAuth()}
        disabled={submitting}
      >
        ✕
      </button>

      <div class="auth-emblem" aria-hidden="true">⚔</div>
      <p class="auth-eyebrow">Akun Casus Belli</p>
      <h2 id="auth-title" class="auth-title">
        {#if isRegister}
          Dirikan <span class="shimmer-text">Kerajaanmu</span>
        {:else}
          Kembali ke <span class="shimmer-text">Istana</span>
        {/if}
      </h2>

      {#if reasonCopy}
        <div class="auth-reason">
          <span class="auth-reason-icon" aria-hidden="true">🔒</span>
          <div>
            <strong class="auth-reason-title">{reasonCopy.title}</strong>
            <p class="auth-reason-body">{reasonCopy.body}</p>
          </div>
        </div>
      {:else}
        <p class="auth-subtitle">
          {#if isRegister}
            Daftar untuk menyimpan progres kampanye dan identitas kerajaanmu.
          {:else}
            Masuk untuk melanjutkan progres dan identitas kerajaanmu.
          {/if}
        </p>
      {/if}

      <div class="auth-tabs" role="tablist" aria-label="Pilih mode akun">
        <button
          type="button"
          role="tab"
          id="auth-tab-login"
          aria-selected={mode === 'login'}
          aria-controls="auth-panel"
          class="auth-tab {mode === 'login' ? 'active' : ''}"
          onclick={() => switchMode('login')}
          disabled={submitting}
        >
          Masuk
        </button>
        <button
          type="button"
          role="tab"
          id="auth-tab-register"
          aria-selected={mode === 'register'}
          aria-controls="auth-panel"
          class="auth-tab {mode === 'register' ? 'active' : ''}"
          onclick={() => switchMode('register')}
          disabled={submitting}
        >
          Daftar
        </button>
      </div>

      <div
        id="auth-panel"
        role="tabpanel"
        aria-labelledby={mode === 'login' ? 'auth-tab-login' : 'auth-tab-register'}
      >
      <form
        class="auth-form"
        onsubmit={handleSubmit}
        oninput={() => { if (error) error = ''; }}
        novalidate
      >
        <div class="auth-field">
          <label class="auth-label" for="auth-email">Email</label>
          <input
            id="auth-email"
            class="input auth-input"
            type="email"
            name="email"
            autocomplete="email"
            inputmode="email"
            placeholder="nama@kerajaan.id"
            maxlength={254}
            bind:this={emailInput}
            bind:value={email}
            disabled={submitting}
            aria-invalid={error && !email.trim() ? 'true' : undefined}
          />
        </div>

        <div class="auth-field">
          <label class="auth-label" for="auth-password">
            Password
            {#if isRegister}
              <span class="auth-hint">Minimal 8 karakter</span>
            {/if}
          </label>
          <div class="auth-password-wrap">
            <input
              id="auth-password"
              class="input auth-input auth-password"
              type={showPassword ? 'text' : 'password'}
              name="password"
              autocomplete={isRegister ? 'new-password' : 'current-password'}
              placeholder="••••••••"
              maxlength={128}
              bind:value={password}
              disabled={submitting}
            />
            <button
              type="button"
              class="auth-toggle"
              aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
              aria-pressed={showPassword}
              onclick={() => (showPassword = !showPassword)}
              disabled={submitting}
            >
              {showPassword ? 'Tutup' : 'Lihat'}
            </button>
          </div>
        </div>

        {#if isRegister}
          <div class="auth-field">
            <label class="auth-label" for="auth-display-name">Nama Panggilan</label>
            <input
              id="auth-display-name"
              class="input auth-input"
              type="text"
              name="displayName"
              autocomplete="nickname"
              placeholder="Mis. Lord Arka"
              maxlength={40}
              bind:value={displayName}
              disabled={submitting}
            />
          </div>

          <div class="auth-field">
            <label class="auth-label" for="auth-kingdom-name">
              Nama Kerajaan
              <span class="auth-hint">Opsional</span>
            </label>
            <input
              id="auth-kingdom-name"
              class="input auth-input"
              type="text"
              name="kingdomName"
              autocomplete="organization"
              placeholder="Mis. Kerajaan Fajar"
              maxlength={40}
              bind:value={kingdomName}
              disabled={submitting}
            />
          </div>
        {/if}

        {#if error}
          <div class="auth-error" role="alert">
            <span aria-hidden="true">⚠</span>
            <span>{error}</span>
          </div>
        {/if}

        <button type="submit" class="auth-submit" disabled={submitting}>
          {#if submitting}
            <span class="auth-spinner" aria-hidden="true"></span>
            <span>{isRegister ? 'Mendirikan Kerajaan...' : 'Memeriksa Gerbang...'}</span>
          {:else if isRegister}
            <span>Daftar &amp; Mulai</span>
            <span aria-hidden="true">→</span>
          {:else}
            <span>Masuk ke Istana</span>
            <span aria-hidden="true">→</span>
          {/if}
        </button>
      </form>
      </div>

      <p class="auth-switch">
        {#if isRegister}
          Sudah punya akun?
          <button type="button" class="auth-link" onclick={() => switchMode('login')} disabled={submitting}>
            Masuk di sini
          </button>
        {:else}
          Belum punya akun?
          <button type="button" class="auth-link" onclick={() => switchMode('register')} disabled={submitting}>
            Daftar gratis
          </button>
        {/if}
      </p>

      <div class="auth-guest-row">
        <span class="auth-guest-note">Kamu tetap bisa bermain sebagai tamu tanpa akun.</span>
        <button
          type="button"
          class="auth-guest-btn"
          onclick={() => auth.closeAuth()}
          disabled={submitting}
        >
          Lanjut sebagai tamu
        </button>
      </div>
    </div>
  </div>
{/if}

<style>
  .auth-overlay {
    position: fixed;
    inset: 0;
    z-index: 200;
    display: grid;
    place-items: center;
    padding: 1rem;
    overflow-y: auto;
  }

  .auth-backdrop {
    position: fixed;
    inset: 0;
    width: 100%;
    height: 100%;
    border: none;
    padding: 0;
    background: rgba(4, 4, 10, 0.78);
    backdrop-filter: blur(8px);
    -webkit-backdrop-filter: blur(8px);
    cursor: default;
  }

  .auth-dialog {
    position: relative;
    z-index: 1;
    width: min(440px, 100%);
    max-height: calc(100dvh - 2rem);
    overflow-y: auto;
    padding: 2rem 1.75rem 1.5rem;
    border-radius: 24px;
    background:
      radial-gradient(ellipse 90% 45% at 50% 0%, rgba(212, 160, 23, 0.14) 0%, transparent 70%),
      linear-gradient(165deg, #17172a 0%, #0d0d18 100%);
    border: 1px solid rgba(245, 200, 66, 0.28);
    box-shadow:
      0 0 0 1px rgba(245, 200, 66, 0.06),
      inset 0 1px 0 rgba(255, 255, 255, 0.06),
      0 30px 80px rgba(0, 0, 0, 0.7),
      0 0 60px rgba(212, 160, 23, 0.12);
    color: var(--parchment);
    animation: auth-rise 0.35s var(--ease-out);
  }

  @keyframes auth-rise {
    from { opacity: 0; transform: translateY(14px) scale(0.97); }
    to   { opacity: 1; transform: translateY(0) scale(1); }
  }

  .auth-close {
    position: absolute;
    top: 0.85rem;
    right: 0.85rem;
    width: 34px;
    height: 34px;
    display: grid;
    place-items: center;
    border-radius: 50%;
    border: 1px solid rgba(245, 200, 66, 0.18);
    background: rgba(255, 255, 255, 0.04);
    color: rgba(232, 213, 163, 0.65);
    font-size: 0.8rem;
    line-height: 1;
    cursor: pointer;
    transition: background 0.2s, color 0.2s, border-color 0.2s;
  }

  .auth-close:hover:not(:disabled) {
    background: rgba(245, 200, 66, 0.12);
    border-color: rgba(245, 200, 66, 0.45);
    color: var(--gold-bright);
  }

  .auth-close:disabled { opacity: 0.4; cursor: not-allowed; }

  .auth-emblem {
    width: 46px;
    height: 46px;
    display: grid;
    place-items: center;
    margin: 0 auto 0.65rem;
    border-radius: 50%;
    font-size: 1.25rem;
    color: var(--gold-bright);
    background: radial-gradient(circle at 50% 35%, rgba(245, 200, 66, 0.22), rgba(212, 160, 23, 0.05) 70%);
    border: 1px solid rgba(245, 200, 66, 0.35);
    box-shadow: 0 0 26px rgba(212, 160, 23, 0.18);
  }

  .auth-eyebrow {
    text-align: center;
    font-family: var(--font-title);
    font-size: 0.6rem;
    letter-spacing: 0.3em;
    text-transform: uppercase;
    color: rgba(232, 213, 163, 0.45);
    margin-bottom: 0.35rem;
  }

  .auth-title {
    text-align: center;
    font-family: var(--font-title);
    font-size: 1.55rem;
    letter-spacing: 0.06em;
    color: var(--parchment);
    margin-bottom: 0.75rem;
  }

  .auth-subtitle {
    text-align: center;
    font-family: var(--font-lore);
    font-size: 0.9rem;
    line-height: 1.6;
    color: rgba(232, 213, 163, 0.6);
    margin-bottom: 1rem;
  }

  .auth-reason {
    display: flex;
    gap: 0.65rem;
    align-items: flex-start;
    padding: 0.8rem 0.9rem;
    margin-bottom: 1rem;
    border-radius: 12px;
    background: rgba(245, 200, 66, 0.07);
    border: 1px solid rgba(245, 200, 66, 0.22);
  }

  .auth-reason-icon { font-size: 0.95rem; line-height: 1.5; }

  .auth-reason-title {
    display: block;
    font-family: var(--font-title);
    font-size: 0.72rem;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: var(--gold-bright);
    margin-bottom: 0.2rem;
  }

  .auth-reason-body {
    font-size: 0.82rem;
    line-height: 1.55;
    color: rgba(232, 213, 163, 0.8);
  }

  .auth-tabs {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 4px;
    padding: 4px;
    margin-bottom: 1.1rem;
    border-radius: 12px;
    background: rgba(255, 255, 255, 0.035);
    border: 1px solid rgba(255, 255, 255, 0.06);
  }

  .auth-tab {
    padding: 0.55rem 0.5rem;
    border-radius: 9px;
    border: 1px solid transparent;
    background: transparent;
    color: rgba(232, 213, 163, 0.55);
    font-family: var(--font-title);
    font-size: 0.75rem;
    font-weight: 700;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    cursor: pointer;
    transition: background 0.2s, color 0.2s, border-color 0.2s;
  }

  .auth-tab:hover:not(:disabled):not(.active) {
    color: var(--parchment);
    background: rgba(255, 255, 255, 0.04);
  }

  .auth-tab.active {
    color: var(--gold-bright);
    background: linear-gradient(135deg, rgba(212, 160, 23, 0.28), rgba(245, 200, 66, 0.1));
    border-color: rgba(245, 200, 66, 0.4);
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08);
  }

  .auth-tab:disabled { opacity: 0.5; cursor: not-allowed; }

  .auth-form {
    display: flex;
    flex-direction: column;
    gap: 0.8rem;
  }

  .auth-field {
    display: flex;
    flex-direction: column;
    gap: 0.3rem;
  }

  .auth-label {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.5rem;
    font-family: var(--font-title);
    font-size: 0.66rem;
    font-weight: 700;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    color: rgba(232, 213, 163, 0.7);
  }

  .auth-hint {
    font-family: var(--font-body);
    font-size: 0.68rem;
    letter-spacing: 0.02em;
    text-transform: none;
    color: rgba(232, 213, 163, 0.4);
  }

  .auth-input {
    width: 100%;
    min-height: 44px;
    padding: 0.65rem 0.85rem;
    border-radius: 10px;
    font-size: 0.92rem;
  }

  .auth-password-wrap {
    position: relative;
  }

  .auth-password {
    padding-right: 4.25rem;
  }

  .auth-toggle {
    position: absolute;
    top: 50%;
    right: 0.4rem;
    transform: translateY(-50%);
    padding: 0.35rem 0.6rem;
    border-radius: 7px;
    border: none;
    background: transparent;
    color: rgba(232, 213, 163, 0.55);
    font-family: var(--font-title);
    font-size: 0.6rem;
    font-weight: 700;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    cursor: pointer;
    transition: color 0.2s, background 0.2s;
  }

  .auth-toggle:hover:not(:disabled) {
    color: var(--gold-bright);
    background: rgba(245, 200, 66, 0.08);
  }

  .auth-toggle:disabled { opacity: 0.4; cursor: not-allowed; }

  .auth-error {
    display: flex;
    align-items: flex-start;
    gap: 0.5rem;
    padding: 0.6rem 0.75rem;
    border-radius: 10px;
    background: rgba(231, 76, 60, 0.12);
    border: 1px solid rgba(231, 76, 60, 0.35);
    color: #f1a7a0;
    font-size: 0.8rem;
    line-height: 1.45;
  }

  .auth-submit {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.55rem;
    width: 100%;
    min-height: 46px;
    margin-top: 0.2rem;
    padding: 0.75rem 1rem;
    border-radius: 12px;
    border: 1px solid rgba(245, 200, 66, 0.6);
    background: linear-gradient(135deg, #b8860b 0%, #d4a017 40%, #f5c842 60%, #d4a017 80%, #8a6a0a 100%);
    background-size: 200% auto;
    color: #1a0e00;
    font-family: var(--font-title);
    font-size: 0.82rem;
    font-weight: 700;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    cursor: pointer;
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, 0.25),
      0 8px 24px rgba(0, 0, 0, 0.4);
    transition: transform 0.2s var(--ease-out), box-shadow 0.2s, background-position 0.4s;
  }

  .auth-submit:hover:not(:disabled) {
    transform: translateY(-1px);
    background-position: right center;
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, 0.3),
      0 10px 28px rgba(0, 0, 0, 0.5),
      0 0 26px rgba(212, 160, 23, 0.3);
  }

  .auth-submit:active:not(:disabled) { transform: translateY(0); }

  .auth-submit:disabled {
    opacity: 0.65;
    cursor: progress;
  }

  .auth-spinner {
    width: 14px;
    height: 14px;
    border-radius: 50%;
    border: 2px solid rgba(26, 14, 0, 0.3);
    border-top-color: #1a0e00;
    animation: auth-spin 0.7s linear infinite;
  }

  @keyframes auth-spin {
    to { transform: rotate(360deg); }
  }

  .auth-switch {
    margin-top: 0.9rem;
    text-align: center;
    font-size: 0.8rem;
    color: rgba(232, 213, 163, 0.55);
  }

  .auth-link {
    padding: 0.1rem 0.2rem;
    border: none;
    background: none;
    color: var(--gold-bright);
    font-family: inherit;
    font-size: inherit;
    text-decoration: underline;
    text-underline-offset: 3px;
    cursor: pointer;
  }

  .auth-link:hover:not(:disabled) { color: #ffe08a; }
  .auth-link:disabled { opacity: 0.5; cursor: not-allowed; }

  .auth-guest-row {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.4rem;
    margin-top: 1rem;
    padding-top: 0.9rem;
    border-top: 1px solid rgba(245, 200, 66, 0.1);
    text-align: center;
  }

  .auth-guest-note {
    font-size: 0.72rem;
    color: rgba(232, 213, 163, 0.4);
  }

  .auth-guest-btn {
    padding: 0.35rem 0.8rem;
    border-radius: 100px;
    border: 1px solid rgba(245, 200, 66, 0.2);
    background: rgba(255, 255, 255, 0.03);
    color: rgba(232, 213, 163, 0.75);
    font-family: var(--font-title);
    font-size: 0.64rem;
    font-weight: 700;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    cursor: pointer;
    transition: border-color 0.2s, color 0.2s, background 0.2s;
  }

  .auth-guest-btn:hover:not(:disabled) {
    color: var(--parchment);
    border-color: rgba(245, 200, 66, 0.45);
    background: rgba(245, 200, 66, 0.08);
  }

  .auth-guest-btn:disabled { opacity: 0.4; cursor: not-allowed; }

  .auth-dialog button:focus-visible,
  .auth-dialog input:focus-visible {
    outline: 2px solid var(--gold-bright);
    outline-offset: 2px;
  }

  .auth-input:focus-visible {
    border-color: rgba(245, 200, 66, 0.6);
  }

  @media (max-width: 480px) {
    .auth-dialog {
      padding: 1.6rem 1.1rem 1.2rem;
      border-radius: 20px;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .auth-dialog { animation: none; }
    .auth-spinner { animation-duration: 1.5s; }
  }
</style>
