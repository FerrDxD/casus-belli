<script lang="ts">
  import { auth } from '../lib/auth.svelte.js';

  const initial = $derived(
    (auth.user?.displayName ?? '?').trim().charAt(0).toUpperCase() || '?'
  );
  const chipColor = $derived(auth.user?.kingdomColor || '#d4a017');
  const displayName = $derived(auth.user?.displayName ?? '');
  const kingdomName = $derived(auth.user?.kingdomName ?? '');
</script>

<div class="account-dock">
  {#if auth.status === 'user' && auth.user}
    <div class="account-chip" style="--chip-color: {chipColor}">
      <span class="account-avatar" aria-hidden="true">{initial}</span>
      <span class="account-meta">
        <span class="account-name" title={displayName}>{displayName}</span>
        <span class="account-sub" title={kingdomName}>{kingdomName}</span>
      </span>
      <button
        type="button"
        class="account-btn logout"
        onclick={() => auth.logout()}
        aria-label="Keluar dari akun"
      >
        Keluar
      </button>
    </div>
  {:else}
    <div class="account-chip guest">
      <span class="guest-dot" aria-hidden="true"></span>
      <span class="account-meta">
        <span class="account-name">Mode Tamu</span>
        <span class="account-sub">Progres belum tersimpan</span>
      </span>
      <button
        type="button"
        class="account-btn login"
        onclick={() => auth.openAuth('login')}
      >
        Masuk
      </button>
    </div>
  {/if}

  {#if auth.flash}
    <div class="account-flash" role="status" aria-live="polite">
      {auth.flash}
    </div>
  {/if}
</div>

<style>
  .account-dock {
    position: fixed;
    top: max(0.9rem, env(safe-area-inset-top));
    right: max(0.9rem, env(safe-area-inset-right));
    z-index: 80;
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 0.5rem;
    pointer-events: none;
  }

  .account-dock > * {
    pointer-events: auto;
  }

  .account-chip {
    display: flex;
    align-items: center;
    gap: 0.55rem;
    padding: 0.3rem 0.35rem 0.3rem 0.4rem;
    border-radius: 100px;
    background: rgba(13, 13, 24, 0.82);
    backdrop-filter: blur(14px);
    -webkit-backdrop-filter: blur(14px);
    border: 1px solid rgba(245, 200, 66, 0.22);
    box-shadow: 0 6px 24px rgba(0, 0, 0, 0.45);
    max-width: min(320px, calc(100vw - 1.8rem));
  }

  .account-chip.guest {
    padding-left: 0.85rem;
  }

  .guest-dot {
    width: 8px;
    height: 8px;
    flex-shrink: 0;
    border-radius: 50%;
    background: var(--gold-warm);
    box-shadow: 0 0 0 3px rgba(212, 160, 23, 0.18);
  }

  .account-avatar {
    width: 30px;
    height: 30px;
    flex-shrink: 0;
    display: grid;
    place-items: center;
    border-radius: 50%;
    background: var(--chip-color, #d4a017);
    color: #0a0a0f;
    font-family: var(--font-title);
    font-size: 0.8rem;
    font-weight: 700;
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.3);
  }

  .account-meta {
    display: flex;
    flex-direction: column;
    line-height: 1.2;
    min-width: 0;
    text-align: left;
  }

  .account-name {
    font-family: var(--font-title);
    font-size: 0.76rem;
    font-weight: 700;
    letter-spacing: 0.04em;
    color: var(--parchment);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    max-width: 150px;
  }

  .account-sub {
    font-size: 0.6rem;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: rgba(232, 213, 163, 0.45);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    max-width: 150px;
  }

  .account-btn {
    flex-shrink: 0;
    padding: 0.42rem 0.85rem;
    border-radius: 100px;
    border: 1px solid transparent;
    font-family: var(--font-title);
    font-size: 0.66rem;
    font-weight: 700;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    cursor: pointer;
    transition: transform 0.2s var(--ease-out), box-shadow 0.2s, background 0.2s, border-color 0.2s, color 0.2s;
  }

  .account-btn.login {
    background: linear-gradient(135deg, #d4a017, #f5c842);
    border-color: rgba(245, 200, 66, 0.6);
    color: #1a0e00;
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.25);
  }

  .account-btn.login:hover {
    transform: translateY(-1px);
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, 0.3),
      0 0 18px rgba(245, 200, 66, 0.4);
  }

  .account-btn.logout {
    background: rgba(255, 255, 255, 0.04);
    border-color: rgba(245, 200, 66, 0.2);
    color: rgba(232, 213, 163, 0.7);
  }

  .account-btn.logout:hover {
    color: var(--parchment);
    border-color: rgba(245, 200, 66, 0.45);
    background: rgba(245, 200, 66, 0.08);
  }

  .account-btn:active { transform: translateY(0) scale(0.97); }

  .account-btn:focus-visible {
    outline: 2px solid var(--gold-bright);
    outline-offset: 2px;
  }

  .account-flash {
    max-width: 290px;
    padding: 0.55rem 0.8rem;
    border-radius: 12px;
    background: rgba(16, 16, 28, 0.96);
    border: 1px solid rgba(245, 200, 66, 0.3);
    box-shadow: 0 10px 30px rgba(0, 0, 0, 0.5);
    color: var(--parchment);
    font-size: 0.78rem;
    line-height: 1.45;
    text-align: left;
    animation: flash-in 0.25s var(--ease-out);
  }

  @keyframes flash-in {
    from { opacity: 0; transform: translateY(-6px); }
    to   { opacity: 1; transform: translateY(0); }
  }

  @media (max-width: 600px) {
    .account-sub { display: none; }
    .account-name { max-width: 96px; font-size: 0.7rem; }
    .account-btn { padding: 0.38rem 0.65rem; font-size: 0.62rem; }
    .account-chip { gap: 0.4rem; }
  }

  @media (max-width: 430px) {
    .account-chip.guest .account-meta { display: none; }
    .account-chip.guest { padding-left: 0.5rem; }
    .account-chip.guest .guest-dot { margin-left: 0.25rem; }
  }

  @media (prefers-reduced-motion: reduce) {
    .account-flash { animation: none; }
  }
</style>
