<script lang="ts">
  import { onMount } from 'svelte';

  let {
    assigned,
    myKingdomName,
    opponentKingdomName,
    myColor = '#e74c3c',
    aiColor = '#3498db',
    onConfirm,
  }: {
    assigned: 'pro' | 'contra';
    myKingdomName: string;
    opponentKingdomName: string;
    myColor?: string;
    aiColor?: string;
    onConfirm: () => void;
  } = $props();

  type Side = 'pro' | 'contra';

  const SPIN_MS = 3200;
  const SPINS = 7;

  const SIDE_COPY: Record<Side, { label: string; verb: string; blurb: string }> = {
    pro: {
      label: 'PRO',
      verb: 'MEMBELA',
      blurb: 'Engkau berjuang untuk mendukung topik debat.',
    },
    contra: {
      label: 'KONTRA',
      verb: 'MENENTANG',
      blurb: 'Engkau berjuang untuk menolak topik debat.',
    },
  };

  function normalize(side: string | undefined): Side {
    return side === 'contra' ? 'contra' : 'pro';
  }

  const mySide = $derived(normalize(assigned));
  const enemySide = $derived<Side>(mySide === 'pro' ? 'contra' : 'pro');
  const myCopy = $derived(SIDE_COPY[mySide]);
  const enemyCopy = $derived(SIDE_COPY[enemySide]);

  // The server already decided the side; the disc only animates toward it.
  const targetRotation = $derived(
    SPINS * 360 + (mySide === 'contra' ? 180 : 0)
  );

  const prefersReduced =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  let rotation = $state(0);
  let revealed = $state(false);
  let confirmBtn = $state<HTMLButtonElement | null>(null);
  let revealTimer: ReturnType<typeof setTimeout> | undefined;

  onMount(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    // With reduced motion the result is shown immediately, no spinning.
    if (prefersReduced) {
      rotation = targetRotation;
      revealed = true;
      return () => {
        document.body.style.overflow = previousOverflow;
      };
    }

    // Two frames so the browser paints the starting rotation before the
    // transition begins; otherwise the disc snaps straight to the result.
    let secondFrame = 0;
    const firstFrame = requestAnimationFrame(() => {
      secondFrame = requestAnimationFrame(() => {
        rotation = targetRotation;
      });
    });

    // Fallback in case transitionend never fires (e.g. tab in background).
    revealTimer = setTimeout(() => {
      revealed = true;
    }, SPIN_MS + 150);

    return () => {
      cancelAnimationFrame(firstFrame);
      cancelAnimationFrame(secondFrame);
      if (revealTimer) clearTimeout(revealTimer);
      document.body.style.overflow = previousOverflow;
    };
  });

  function onDiscTransitionEnd(e: TransitionEvent) {
    if (e.target !== e.currentTarget || e.propertyName !== 'transform') return;
    if (revealTimer) {
      clearTimeout(revealTimer);
      revealTimer = undefined;
    }
    revealed = true;
  }

  $effect(() => {
    if (revealed && confirmBtn) {
      // Keep the panel scrolled to its top: the result headline should stay
      // visible above the CTA on short viewports.
      confirmBtn.focus({ preventScroll: true });
    }
  });
</script>

<div
  class="spin-overlay"
  role="dialog"
  aria-modal="true"
  aria-label="Undian sisi debat"
>
  <div class="atmo-glow" aria-hidden="true"></div>

  <div class="spin-panel">
    <div class="panel-corner tl" aria-hidden="true"></div>
    <div class="panel-corner tr" aria-hidden="true"></div>
    <div class="panel-corner bl" aria-hidden="true"></div>
    <div class="panel-corner br" aria-hidden="true"></div>

    <header class="spin-header">
      <span class="spin-eyebrow">✦ Gulungan Takdir ✦</span>
      <h2 class="spin-title">Undian Sisi Debat</h2>
      <p class="spin-sub">
        Takdir menentukan apakah engkau berjuang <strong>membela</strong> atau
        <strong>menentang</strong> topik.
      </p>
    </header>

    <!-- ── Two-sided spinning disc ── -->
    <div class="disc-stage">
      <div class="disc-pointer" aria-hidden="true"></div>
      <div class="disc-glow {revealed ? mySide : ''}" aria-hidden="true"></div>
      <div class="disc-outer {revealed ? 'settled ' + mySide : ''}">
        <div
          class="disc-inner"
          style="transform: rotateY({rotation}deg)"
          ontransitionend={onDiscTransitionEnd}
        >
          <div class="disc-face face-pro">
            <span class="face-cap">SISI</span>
            <span class="face-word">PRO</span>
            <span class="face-verb">Membela</span>
          </div>
          <div class="disc-face face-contra">
            <span class="face-cap">SISI</span>
            <span class="face-word">KONTRA</span>
            <span class="face-verb">Menentang</span>
          </div>
        </div>
      </div>
    </div>

    <!-- ── Combatants strip (while spinning; the result cards name both sides) ── -->
    {#if !revealed}
      <div class="duel-strip">
        <div class="duelist mine" style="--k:{myColor}">
          <span class="duelist-tag">👑 Kamu</span>
          <span class="duelist-name">{myKingdomName}</span>
        </div>
        <span class="duel-vs" aria-hidden="true">VS</span>
        <div class="duelist foe" style="--k:{aiColor}">
          <span class="duelist-tag">🤖 Lawan</span>
          <span class="duelist-name">{opponentKingdomName}</span>
        </div>
      </div>
    {/if}

    <!-- ── Live status / result ── -->
    <div class="status-region" aria-live="polite">
      {#if !revealed}
        <p class="spinning-text">
          Takdir sedang memutar arah<span class="dot-anim" aria-hidden="true"><span>.</span><span>.</span><span>.</span></span>
        </p>
      {:else}
        <div class="result-block">
          <p class="result-headline">
            Engkau Berjuang Sebagai
            <span class="side-badge {mySide}">{myCopy.label}</span>
          </p>
          <p class="result-blurb">{myCopy.blurb}</p>

          <div class="side-cards">
            <div class="side-card mine {mySide}">
              <span class="side-card-role">Sisi Kamu</span>
              <span class="side-card-side">{myCopy.label}</span>
              <span class="side-card-verb">{myCopy.verb} topik</span>
              <span class="side-card-turn">⚔ Menyerang lebih dulu</span>
            </div>
            <div class="side-card foe {enemySide}">
              <span class="side-card-role">{opponentKingdomName}</span>
              <span class="side-card-side">{enemyCopy.label}</span>
              <span class="side-card-verb">{enemyCopy.verb} topik</span>
              <span class="side-card-turn">🛡 Membalas kemudian</span>
            </div>
          </div>
        </div>
      {/if}
    </div>

    <div class="spin-actions">
      {#if revealed}
        <button
          id="btn-enter-battle"
          type="button"
          class="btn-enter"
          bind:this={confirmBtn}
          onclick={onConfirm}
        >
          <span class="enter-ico">⚔</span>
          <span>Masuk Medan Perang</span>
          <span class="enter-ico">⚔</span>
        </button>
        <p class="enter-note">
          Kamu selalu mendapat giliran pertama, apa pun sisi yang kau dapat.
        </p>
      {:else}
        <p class="enter-note waiting">Siapkan strategimu...</p>
      {/if}
    </div>
  </div>
</div>

<style>
  .spin-overlay {
    position: fixed;
    inset: 0;
    z-index: 1000;
    display: flex;
    /* flex-start + auto margins on the panel centers it when it fits and
       lets it scroll from the top when it is taller than the viewport. */
    align-items: flex-start;
    justify-content: center;
    padding: 1.25rem;
    background: radial-gradient(ellipse at 50% 40%, rgba(24, 18, 10, 0.92) 0%, rgba(6, 6, 12, 0.96) 70%);
    backdrop-filter: blur(6px);
    -webkit-backdrop-filter: blur(6px);
    overflow-y: auto;
  }

  .atmo-glow {
    position: absolute;
    inset: 0;
    pointer-events: none;
    background:
      radial-gradient(ellipse 55% 40% at 50% 45%, rgba(245, 200, 66, 0.12) 0%, transparent 70%),
      radial-gradient(ellipse 70% 50% at 50% 110%, rgba(231, 76, 60, 0.08) 0%, transparent 65%);
  }

  .spin-panel {
    position: relative;
    z-index: 1;
    width: 100%;
    max-width: 540px;
    margin: auto 0;
    padding: 2rem 1.75rem 1.75rem;
    background: linear-gradient(180deg, rgba(28, 28, 46, 0.98) 0%, rgba(15, 15, 26, 0.99) 100%);
    border: 1px solid rgba(245, 200, 66, 0.32);
    border-radius: 6px;
    box-shadow:
      0 0 0 1px rgba(0, 0, 0, 0.6),
      0 0 60px rgba(245, 200, 66, 0.1),
      0 30px 80px rgba(0, 0, 0, 0.75),
      inset 0 1px 0 rgba(245, 200, 66, 0.14);
    text-align: center;
  }

  .panel-corner {
    position: absolute;
    width: 22px;
    height: 22px;
    pointer-events: none;
  }

  .panel-corner::before,
  .panel-corner::after {
    content: '';
    position: absolute;
    background: rgba(245, 200, 66, 0.6);
  }

  .panel-corner::before { width: 100%; height: 2px; top: 0; left: 0; }
  .panel-corner::after { width: 2px; height: 100%; top: 0; left: 0; }
  .panel-corner.tl { top: -1px; left: -1px; }
  .panel-corner.tr { top: -1px; right: -1px; transform: scaleX(-1); }
  .panel-corner.bl { bottom: -1px; left: -1px; transform: scaleY(-1); }
  .panel-corner.br { bottom: -1px; right: -1px; transform: scale(-1); }

  /* ── Header ── */
  .spin-header {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.4rem;
  }

  .spin-eyebrow {
    font-family: var(--font-title);
    font-size: 0.65rem;
    letter-spacing: 0.22em;
    text-transform: uppercase;
    color: var(--gold-warm);
  }

  .spin-title {
    font-family: var(--font-title);
    font-size: clamp(1.4rem, 4vw, 1.9rem);
    letter-spacing: 0.08em;
    color: var(--gold-bright);
    text-shadow: 0 0 24px rgba(245, 200, 66, 0.3);
    line-height: 1.15;
  }

  .spin-sub {
    font-family: var(--font-lore);
    font-size: 0.95rem;
    line-height: 1.55;
    color: rgba(232, 213, 163, 0.62);
    max-width: 400px;
  }

  .spin-sub strong { color: var(--parchment); font-weight: 600; }

  /* ── Disc ── */
  .disc-stage {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    height: 236px;
    margin: 0.75rem 0 0.5rem;
    perspective: 1000px;
  }

  .disc-pointer {
    position: absolute;
    top: 8px;
    left: 50%;
    transform: translateX(-50%);
    width: 0;
    height: 0;
    border-left: 11px solid transparent;
    border-right: 11px solid transparent;
    border-top: 16px solid var(--gold-bright);
    filter: drop-shadow(0 0 8px rgba(245, 200, 66, 0.7));
    z-index: 4;
  }

  .disc-glow {
    position: absolute;
    width: 230px;
    height: 230px;
    border-radius: 50%;
    filter: blur(26px);
    opacity: 0.35;
    background: radial-gradient(circle, rgba(245, 200, 66, 0.55) 0%, transparent 70%);
    transition: opacity 0.6s, background 0.6s;
    pointer-events: none;
  }

  .disc-glow.pro { opacity: 0.75; background: radial-gradient(circle, rgba(245, 200, 66, 0.7) 0%, transparent 70%); }
  .disc-glow.contra { opacity: 0.75; background: radial-gradient(circle, rgba(231, 76, 60, 0.65) 0%, transparent 70%); }

  .disc-outer {
    position: relative;
    width: 190px;
    height: 190px;
    margin-top: 20px;
    border-radius: 50%;
    padding: 7px;
    background: conic-gradient(
      from 0deg,
      var(--gold-warm),
      var(--gold-bright),
      #8a6a0a,
      var(--gold-bright),
      var(--gold-warm),
      #8a6a0a,
      var(--gold-bright),
      var(--gold-warm)
    );
    box-shadow:
      0 0 0 1px rgba(0, 0, 0, 0.6),
      0 12px 40px rgba(0, 0, 0, 0.6),
      0 0 34px rgba(245, 200, 66, 0.22);
    transition: box-shadow 0.5s;
  }

  .disc-outer.settled.pro {
    box-shadow:
      0 0 0 1px rgba(0, 0, 0, 0.6),
      0 12px 40px rgba(0, 0, 0, 0.6),
      0 0 46px rgba(245, 200, 66, 0.55);
  }

  .disc-outer.settled.contra {
    box-shadow:
      0 0 0 1px rgba(0, 0, 0, 0.6),
      0 12px 40px rgba(0, 0, 0, 0.6),
      0 0 46px rgba(231, 76, 60, 0.55);
  }

  .disc-inner {
    position: relative;
    width: 100%;
    height: 100%;
    transform-style: preserve-3d;
    transition: transform 3.2s cubic-bezier(0.12, 0.78, 0.18, 1);
    will-change: transform;
  }

  .disc-face {
    position: absolute;
    inset: 0;
    border-radius: 50%;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 1px;
    backface-visibility: hidden;
    -webkit-backface-visibility: hidden;
    border: 2px solid rgba(255, 255, 255, 0.14);
    overflow: hidden;
  }

  .disc-face::after {
    content: '';
    position: absolute;
    inset: 10px;
    border-radius: 50%;
    border: 1px dashed rgba(0, 0, 0, 0.28);
    pointer-events: none;
  }

  .face-pro {
    background: radial-gradient(circle at 35% 28%, #ffe58a 0%, var(--gold-bright) 38%, var(--gold-warm) 78%, #8a6a0a 100%);
    color: #201603;
    box-shadow: inset 0 -8px 18px rgba(0, 0, 0, 0.28), inset 0 8px 14px rgba(255, 255, 255, 0.3);
  }

  .face-contra {
    transform: rotateY(180deg);
    background: radial-gradient(circle at 35% 28%, #ff8a7a 0%, #e74c3c 40%, #a3261a 80%, #52110b 100%);
    color: #fff4ec;
    box-shadow: inset 0 -8px 18px rgba(0, 0, 0, 0.34), inset 0 8px 14px rgba(255, 255, 255, 0.22);
  }

  .face-cap {
    font-family: var(--font-title);
    font-size: 0.6rem;
    letter-spacing: 0.34em;
    opacity: 0.7;
  }

  .face-word {
    font-family: var(--font-title);
    font-weight: 700;
    font-size: 2.1rem;
    letter-spacing: 0.08em;
    line-height: 1;
    text-shadow: 0 1px 0 rgba(255, 255, 255, 0.25);
  }

  .face-contra .face-word { font-size: 1.65rem; }

  .face-verb {
    font-family: var(--font-lore);
    font-size: 0.85rem;
    font-style: italic;
    opacity: 0.85;
  }

  /* ── Duelists strip ── */
  .duel-strip {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.75rem;
    margin-top: 0.35rem;
  }

  .duelist {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
    padding: 0.5rem 0.65rem;
    background: rgba(10, 10, 20, 0.6);
    border: 1px solid rgba(255, 255, 255, 0.06);
    border-bottom: 2px solid var(--k, var(--gold-warm));
    border-radius: var(--radius-sm);
  }

  .duelist-tag {
    font-family: var(--font-title);
    font-size: 0.58rem;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    color: rgba(232, 213, 163, 0.5);
  }

  .duelist-name {
    font-family: var(--font-lore);
    font-size: 0.95rem;
    color: var(--parchment);
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .duel-vs {
    font-family: var(--font-title);
    font-size: 0.72rem;
    letter-spacing: 0.14em;
    color: var(--gold-dim);
    flex-shrink: 0;
  }

  /* ── Status / result ── */
  .status-region {
    margin-top: 1rem;
    min-height: 52px;
  }

  .spinning-text {
    font-family: var(--font-lore);
    font-size: 0.95rem;
    font-style: italic;
    color: rgba(232, 213, 163, 0.6);
    padding: 0.75rem 0;
  }

  .dot-anim {
    display: inline-flex;
    margin-left: 2px;
  }

  .dot-anim span {
    animation: dotPulse 1.2s ease-in-out infinite;
  }

  .dot-anim span:nth-child(2) { animation-delay: 0.2s; }
  .dot-anim span:nth-child(3) { animation-delay: 0.4s; }

  @keyframes dotPulse {
    0%, 100% { opacity: 0.2; }
    50% { opacity: 1; }
  }

  .result-block {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.35rem;
    animation: resultRise 0.45s var(--ease-out, ease-out) both;
  }

  @keyframes resultRise {
    from { opacity: 0; transform: translateY(10px); }
    to   { opacity: 1; transform: translateY(0); }
  }

  .result-headline {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-wrap: wrap;
    gap: 0.5rem;
    font-family: var(--font-title);
    font-size: 1.02rem;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--parchment);
  }

  .side-badge {
    display: inline-block;
    padding: 0.18rem 0.7rem;
    border-radius: 100px;
    font-weight: 700;
    letter-spacing: 0.12em;
    font-size: 0.95rem;
  }

  .side-badge.pro {
    background: linear-gradient(135deg, var(--gold-warm), var(--gold-bright));
    color: #201603;
    box-shadow: 0 0 18px rgba(245, 200, 66, 0.4);
  }

  .side-badge.contra {
    background: linear-gradient(135deg, #b3362a, #e74c3c);
    color: #fff4ec;
    box-shadow: 0 0 18px rgba(231, 76, 60, 0.4);
  }

  .result-blurb {
    font-family: var(--font-lore);
    font-size: 0.9rem;
    font-style: italic;
    color: rgba(232, 213, 163, 0.62);
  }

  .side-cards {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.65rem;
    width: 100%;
    margin-top: 0.65rem;
  }

  .side-card {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
    padding: 0.7rem 0.6rem;
    border-radius: var(--radius-sm);
    background: rgba(10, 10, 20, 0.6);
    border: 1px solid rgba(255, 255, 255, 0.07);
    border-top: 3px solid var(--gold-bright);
  }

  .side-card.contra { border-top-color: #e74c3c; }
  .side-card.mine { background: rgba(245, 200, 66, 0.06); border-color: rgba(245, 200, 66, 0.22); border-top-color: var(--gold-bright); }
  .side-card.mine.contra { border-color: rgba(231, 76, 60, 0.26); border-top-color: #e74c3c; background: rgba(231, 76, 60, 0.07); }

  .side-card-role {
    font-family: var(--font-title);
    font-size: 0.6rem;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    color: rgba(232, 213, 163, 0.5);
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .side-card-side {
    font-family: var(--font-title);
    font-size: 1.25rem;
    font-weight: 700;
    letter-spacing: 0.08em;
    color: var(--gold-bright);
    line-height: 1.15;
  }

  .side-card.contra .side-card-side { color: #f07a6c; }

  .side-card-verb {
    font-family: var(--font-lore);
    font-size: 0.82rem;
    font-style: italic;
    color: rgba(232, 213, 163, 0.72);
  }

  .side-card-turn {
    margin-top: 3px;
    font-family: var(--font-body);
    font-size: 0.7rem;
    color: rgba(232, 213, 163, 0.55);
  }

  /* ── Actions ── */
  .spin-actions {
    margin-top: 1.15rem;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.6rem;
  }

  .btn-enter {
    display: inline-flex;
    align-items: center;
    gap: 0.65rem;
    padding: 0.9rem 2.1rem;
    background: linear-gradient(135deg, #b8860a 0%, var(--gold-bright) 45%, #d4a017 100%);
    border: none;
    border-radius: var(--radius-md);
    font-family: var(--font-title);
    font-size: 1rem;
    font-weight: 700;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: #0a0a0f;
    cursor: pointer;
    transition: transform 0.2s var(--ease-out, ease-out), box-shadow 0.2s;
    box-shadow:
      0 4px 20px rgba(245, 200, 66, 0.3),
      inset 0 1px 0 rgba(255, 255, 255, 0.25);
  }

  .btn-enter:hover {
    transform: translateY(-2px);
    box-shadow:
      0 8px 32px rgba(245, 200, 66, 0.5),
      inset 0 1px 0 rgba(255, 255, 255, 0.3);
  }

  .btn-enter:active { transform: translateY(0) scale(0.98); }

  .btn-enter:focus-visible {
    outline: 2px solid #fff;
    outline-offset: 3px;
  }

  .enter-ico { font-size: 1.05rem; }

  .enter-note {
    font-family: var(--font-lore);
    font-size: 0.8rem;
    font-style: italic;
    color: rgba(232, 213, 163, 0.5);
    text-align: center;
    max-width: 400px;
    line-height: 1.5;
  }

  .enter-note.waiting { color: rgba(232, 213, 163, 0.35); }

  /* ── Responsive ── */
  @media (max-width: 520px) {
    .spin-panel { padding: 1.6rem 1.1rem 1.4rem; }
    .disc-stage { height: 208px; }
    .disc-outer { width: 164px; height: 164px; }
    .face-word { font-size: 1.8rem; }
    .face-contra .face-word { font-size: 1.35rem; }
    .side-cards { grid-template-columns: 1fr; }
    .btn-enter { padding: 0.85rem 1.5rem; font-size: 0.9rem; }
  }

  @media (max-height: 700px) {
    .spin-panel { padding: 1.15rem 1.5rem 1rem; }
    .spin-sub { font-size: 0.82rem; line-height: 1.35; }
    .disc-stage { height: 158px; margin: 0.1rem 0 0; }
    .disc-outer { width: 132px; height: 132px; padding: 6px; margin-top: 16px; }
    .disc-pointer { top: 2px; border-left-width: 9px; border-right-width: 9px; border-top-width: 13px; }
    .disc-glow { width: 170px; height: 170px; }
    .face-cap { font-size: 0.52rem; }
    .face-word { font-size: 1.5rem; }
    .face-contra .face-word { font-size: 1.12rem; }
    .face-verb { font-size: 0.75rem; }
    .status-region { margin-top: 0.55rem; }
    .side-cards { margin-top: 0.45rem; gap: 0.5rem; }
    .side-card { padding: 0.48rem 0.5rem; }
    .side-card-turn { margin-top: 1px; }
    .spin-actions { margin-top: 0.7rem; gap: 0.35rem; }
    .btn-enter { padding: 0.72rem 1.7rem; font-size: 0.9rem; }
    .enter-note { font-size: 0.75rem; line-height: 1.35; }
  }

  @media (prefers-reduced-motion: reduce) {
    .disc-inner { transition: none; }
    .result-block { animation: none; }
    .dot-anim span { animation: none; }
  }
</style>
