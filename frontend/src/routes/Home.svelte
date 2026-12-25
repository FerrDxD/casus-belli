<script lang="ts">
  import { gs } from '../lib/gameState.svelte.js';

  // Floating ember particles
  const embers = Array.from({ length: 18 }, (_, i) => ({
    id: i,
    x: Math.random() * 100,
    startY: 60 + Math.random() * 40,
    size: 1.5 + Math.random() * 3,
    delay: Math.random() * 8,
    duration: 6 + Math.random() * 10,
    drift: (Math.random() - 0.5) * 60,
    opacity: 0.3 + Math.random() * 0.5,
  }));
</script>

<div class="home">

  <!-- ── Layered atmospheric background ── -->
  <div class="atmo-layer fog-back"   aria-hidden="true"></div>
  <div class="atmo-layer fog-mid"    aria-hidden="true"></div>
  <div class="atmo-layer vignette"   aria-hidden="true"></div>
  <div class="atmo-layer scanlines"  aria-hidden="true"></div>

  <!-- ── Battlefield silhouette ── -->
  <div class="battlefield-scene" aria-hidden="true">
    <svg class="scene-svg" viewBox="0 0 1200 340" preserveAspectRatio="xMidYMax meet" xmlns="http://www.w3.org/2000/svg">
      <!-- Sky glow -->
      <radialGradient id="sky-glow" cx="50%" cy="100%" r="60%">
        <stop offset="0%"   stop-color="#8B1A1A" stop-opacity="0.35"/>
        <stop offset="60%"  stop-color="#3d0000" stop-opacity="0.15"/>
        <stop offset="100%" stop-color="#0a0a0f" stop-opacity="0"/>
      </radialGradient>
      <rect width="1200" height="340" fill="url(#sky-glow)"/>

      <!-- Distant hills -->
      <path d="M0,260 Q150,200 300,230 Q450,200 600,220 Q750,195 900,215 Q1050,200 1200,230 L1200,340 L0,340 Z"
            fill="#0d0d18" opacity="0.9"/>
      <!-- Mid hills -->
      <path d="M0,290 Q200,250 400,270 Q600,245 800,265 Q1000,248 1200,270 L1200,340 L0,340 Z"
            fill="#0f0f1e" opacity="0.95"/>

      <!-- Left castle -->
      <g transform="translate(80, 160)" opacity="0.85">
        <!-- Main tower -->
        <rect x="0"  y="40"  width="60" height="100" fill="#111128"/>
        <rect x="10" y="20"  width="18" height="60"  fill="#111128"/>
        <rect x="32" y="15"  width="18" height="65"  fill="#111128"/>
        <!-- Battlements left tower -->
        <rect x="8"  y="12" width="6" height="12" fill="#111128"/>
        <rect x="16" y="12" width="6" height="12" fill="#111128"/>
        <!-- Battlements right tower -->
        <rect x="30" y="8"  width="6" height="12" fill="#111128"/>
        <rect x="38" y="8"  width="6" height="12" fill="#111128"/>
        <!-- Gate arch -->
        <rect x="20" y="90" width="20" height="50" fill="#0a0a14" rx="2"/>
        <!-- Windows glow -->
        <rect x="14" y="50" width="8" height="10" fill="#e74c3c" opacity="0.4" rx="1"/>
        <rect x="38" y="45" width="8" height="10" fill="#e74c3c" opacity="0.3" rx="1"/>
        <!-- Flag -->
        <line x1="39" y1="0" x2="39" y2="18" stroke="#e74c3c" stroke-width="1.5"/>
        <polygon points="39,0 55,7 39,14" fill="#e74c3c" opacity="0.9"/>
        <!-- Castle glow -->
        <rect x="-10" y="0" width="80" height="150" fill="#e74c3c" opacity="0.03" rx="4"/>
      </g>

      <!-- Right castle (mirrored) -->
      <g transform="translate(1060, 155)" opacity="0.85">
        <rect x="0"  y="45"  width="60" height="100" fill="#111128"/>
        <rect x="10" y="22"  width="18" height="65"  fill="#111128"/>
        <rect x="32" y="17"  width="18" height="70"  fill="#111128"/>
        <rect x="8"  y="14" width="6" height="12" fill="#111128"/>
        <rect x="16" y="14" width="6" height="12" fill="#111128"/>
        <rect x="30" y="10"  width="6" height="12" fill="#111128"/>
        <rect x="38" y="10"  width="6" height="12" fill="#111128"/>
        <rect x="20" y="95" width="20" height="50" fill="#0a0a14" rx="2"/>
        <rect x="14" y="55" width="8" height="10" fill="#3498db" opacity="0.4" rx="1"/>
        <rect x="38" y="50" width="8" height="10" fill="#3498db" opacity="0.3" rx="1"/>
        <line x1="21" y1="3" x2="21" y2="21" stroke="#3498db" stroke-width="1.5"/>
        <polygon points="21,3 5,10 21,17" fill="#3498db" opacity="0.9"/>
        <rect x="-10" y="0" width="80" height="155" fill="#3498db" opacity="0.03" rx="4"/>
      </g>

      <!-- Army silhouettes — left (red kingdom) -->
      {#each Array(18) as _, i}
        <g transform="translate({160 + i * 26}, {290 - (i % 3) * 4})" opacity="{0.5 + (i % 3) * 0.15}">
          <!-- Spear -->
          <line x1="5" y1="-22" x2="5" y2="8" stroke="#e74c3c" stroke-width="1" opacity="0.6"/>
          <polygon points="5,-22 3,-14 7,-14" fill="#e74c3c" opacity="0.7"/>
          <!-- Body -->
          <ellipse cx="5" cy="4" rx="3.5" ry="5" fill="#0e0e20"/>
          <!-- Head -->
          <circle cx="5" cy="-4" r="3" fill="#0e0e20"/>
          <!-- Helmet -->
          <path d="M2,-7 Q5,-12 8,-7" fill="#e74c3c" opacity="0.5"/>
        </g>
      {/each}

      <!-- Army silhouettes — right (blue kingdom) -->
      {#each Array(18) as _, i}
        <g transform="translate({1020 - i * 26}, {290 - (i % 3) * 4})" opacity="{0.5 + (i % 3) * 0.15}">
          <line x1="5" y1="-22" x2="5" y2="8" stroke="#3498db" stroke-width="1" opacity="0.6"/>
          <polygon points="5,-22 3,-14 7,-14" fill="#3498db" opacity="0.7"/>
          <ellipse cx="5" cy="4" rx="3.5" ry="5" fill="#0e0e20"/>
          <circle cx="5" cy="-4" r="3" fill="#0e0e20"/>
          <path d="M2,-7 Q5,-12 8,-7" fill="#3498db" opacity="0.5"/>
        </g>
      {/each}

      <!-- Center glow — the battlefield epicenter -->
      <radialGradient id="center-glow" cx="50%" cy="90%" r="20%">
        <stop offset="0%"   stop-color="#f5c842" stop-opacity="0.12"/>
        <stop offset="100%" stop-color="#f5c842" stop-opacity="0"/>
      </radialGradient>
      <rect width="1200" height="340" fill="url(#center-glow)"/>

      <!-- Ground line -->
      <line x1="0" y1="310" x2="1200" y2="310" stroke="rgba(245,200,66,0.06)" stroke-width="1"/>
    </svg>
  </div>

  <!-- ── Ember particles ── -->
  <div class="embers" aria-hidden="true">
    {#each embers as e (e.id)}
      <span
        class="ember"
        style="
          left:{e.x}%;
          bottom:{e.startY - 60}%;
          width:{e.size}px;
          height:{e.size}px;
          opacity:{e.opacity};
          --drift:{e.drift}px;
          animation-delay:{e.delay}s;
          animation-duration:{e.duration}s;
        "
      ></span>
    {/each}
  </div>

  <!-- ── Main hero content ── -->
  <main class="hero">

    <div class="eyebrow">
      <span class="eyebrow-line"></span>
      <span class="eyebrow-text">A Game of Argument & War</span>
      <span class="eyebrow-line"></span>
    </div>

    <h1 class="title">
      <span class="title-line-1">CASUS</span>
      <span class="title-divider">✦</span>
      <span class="title-line-2">BELLI</span>
    </h1>

    <p class="latin-tagline">
      <em>"Jus ad bellum — Hak untuk berperang"</em>
    </p>

    <div class="scroll-separator" aria-hidden="true">
      <svg width="320" height="14" viewBox="0 0 320 14">
        <line x1="0"   y1="7" x2="130" y2="7" stroke="rgba(212,160,23,0.4)" stroke-width="1"/>
        <polygon points="140,1 150,7 140,13" fill="rgba(212,160,23,0.5)"/>
        <circle cx="160" cy="7" r="3" fill="rgba(245,200,66,0.7)"/>
        <polygon points="180,1 170,7 180,13" fill="rgba(212,160,23,0.5)"/>
        <line x1="190" y1="7" x2="320" y2="7" stroke="rgba(212,160,23,0.4)" stroke-width="1"/>
      </svg>
    </div>

    <p class="lore-text">
      Dua kerajaan berhadapan. Satu topik. Tak ada pedang yang diangkat —<br/>
      hanya kata-kata yang diasah menjadi baja. Kualitas argumenmu<br/>
      menentukan nasib pasukanmu di medan perang.
    </p>

    <div class="cta-group">
      <button
        id="btn-start-game"
        class="cta-btn"
        onclick={() => gs.navigateTo('create')}
      >
        <span class="cta-glow"></span>
        <span class="cta-inner">
          <span class="cta-icon">⚔</span>
          <span class="cta-text">Perang Cepat (1v1)</span>
          <span class="cta-arrow">→</span>
        </span>
      </button>

      <button
        id="btn-campaign"
        class="cta-btn campaign-cta"
        onclick={() => gs.navigateTo('campaign')}
      >
        <span class="cta-glow"></span>
        <span class="cta-inner">
          <span class="cta-icon">🗺️</span>
          <span class="cta-text">Kampanye Peta Dunia</span>
          <span class="cta-arrow">→</span>
        </span>
      </button>
    </div>

    <p class="cta-subtext">Lawan AI · 5 Kerajaan Tematik · Turn-based</p>

  </main>

  <!-- ── Bottom fade ── -->
  <div class="bottom-fade" aria-hidden="true"></div>

</div>

<style>
  /* ── Layout ─────────────────────────────────────────────────── */
  .home {
    min-height: 100vh;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    position: relative;
    overflow: hidden;
    background: #080810;
  }

  /* ── Atmospheric layers ──────────────────────────────────────── */
  .atmo-layer {
    position: fixed;
    inset: 0;
    pointer-events: none;
  }

  .fog-back {
    background: radial-gradient(ellipse 120% 60% at 50% 110%,
      rgba(139,26,26,0.18) 0%, transparent 70%);
    animation: fog-drift 20s ease-in-out infinite alternate;
  }

  .fog-mid {
    background: radial-gradient(ellipse 80% 40% at 50% 120%,
      rgba(100,20,20,0.12) 0%, transparent 60%);
    animation: fog-drift 28s ease-in-out infinite alternate-reverse;
  }

  .vignette {
    background: radial-gradient(ellipse 100% 100% at 50% 50%,
      transparent 40%, rgba(0,0,0,0.7) 100%);
  }

  .scanlines {
    background: repeating-linear-gradient(
      0deg,
      transparent,
      transparent 2px,
      rgba(0,0,0,0.03) 2px,
      rgba(0,0,0,0.03) 4px
    );
  }

  @keyframes fog-drift {
    from { transform: translateX(-3%) scaleX(1); }
    to   { transform: translateX(3%) scaleX(1.04); }
  }

  /* ── Battlefield scene ───────────────────────────────────────── */
  .battlefield-scene {
    position: absolute;
    bottom: 0;
    left: 0;
    right: 0;
    height: 45%;
    pointer-events: none;
  }

  .scene-svg {
    width: 100%;
    height: 100%;
    display: block;
  }

  /* ── Ember particles ─────────────────────────────────────────── */
  .embers {
    position: fixed;
    inset: 0;
    pointer-events: none;
  }

  .ember {
    position: absolute;
    background: radial-gradient(circle, #f5c842 0%, #e74c3c 60%, transparent 100%);
    border-radius: 50%;
    animation: ember-rise ease-in infinite;
  }

  @keyframes ember-rise {
    0%   { transform: translateY(0)       translateX(0)         scale(1);   opacity: var(--o, 0.4); }
    50%  { transform: translateY(-40vh)   translateX(calc(var(--drift) * 0.5)) scale(0.7); }
    100% { transform: translateY(-90vh)   translateX(var(--drift))  scale(0.2); opacity: 0; }
  }

  /* ── Hero ───────────────────────────────────────────────────── */
  .hero {
    position: relative;
    z-index: 10;
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    padding: 2rem 2rem 14rem;
    gap: 0;
  }

  /* Eyebrow */
  .eyebrow {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    margin-bottom: 1.5rem;
  }

  .eyebrow-line {
    width: 40px;
    height: 1px;
    background: rgba(212,160,23,0.4);
  }

  .eyebrow-text {
    font-family: var(--font-title);
    font-size: 0.6rem;
    letter-spacing: 0.35em;
    text-transform: uppercase;
    color: var(--gold-dim);
  }

  /* Title */
  .title {
    display: flex;
    align-items: center;
    gap: 1rem;
    font-family: var(--font-title);
    font-size: clamp(4.5rem, 14vw, 10rem);
    font-weight: 900;
    letter-spacing: 0.12em;
    line-height: 1;
    margin-bottom: 0;
    color: transparent;
    background: linear-gradient(180deg,
      #ffffff  0%,
      #f5c842 35%,
      #d4a017 65%,
      #8a6a0a 100%
    );
    -webkit-background-clip: text;
    background-clip: text;
    filter: drop-shadow(0 0 40px rgba(212,160,23,0.35))
            drop-shadow(0 2px 0 rgba(0,0,0,0.8));
    animation: title-breathe 6s ease-in-out infinite;
  }

  @keyframes title-breathe {
    0%, 100% { filter: drop-shadow(0 0 40px rgba(212,160,23,0.35)) drop-shadow(0 2px 0 rgba(0,0,0,0.8)); }
    50%       { filter: drop-shadow(0 0 70px rgba(212,160,23,0.55)) drop-shadow(0 2px 0 rgba(0,0,0,0.8)); }
  }

  .title-divider {
    font-size: clamp(1.5rem, 4vw, 3rem);
    color: var(--gold-dim);
    filter: none;
    -webkit-background-clip: unset;
    background-clip: unset;
    background: none;
    -webkit-text-fill-color: var(--gold-dim);
  }

  /* Latin tagline */
  .latin-tagline {
    margin-top: 1rem;
    font-family: var(--font-lore);
    font-size: clamp(0.85rem, 2vw, 1.05rem);
    color: rgba(232,213,163,0.4);
    letter-spacing: 0.08em;
  }

  /* Ornamental separator */
  .scroll-separator {
    margin: 1.75rem 0;
  }

  /* Lore paragraph */
  .lore-text {
    font-family: var(--font-lore);
    font-size: clamp(0.95rem, 2.2vw, 1.15rem);
    color: rgba(232,213,163,0.65);
    line-height: 1.9;
    max-width: 540px;
    margin-bottom: 2.5rem;
  }

  /* ── CTA Button ─────────────────────────────────────────────── */
  .cta-btn {
    position: relative;
    background: none;
    border: none;
    cursor: pointer;
    padding: 0;
    margin-bottom: 1rem;
  }

  .cta-glow {
    position: absolute;
    inset: -8px;
    background: radial-gradient(ellipse, rgba(212,160,23,0.35) 0%, transparent 70%);
    border-radius: 20px;
    animation: glow-pulse 2.5s ease-in-out infinite;
    pointer-events: none;
  }

  @keyframes glow-pulse {
    0%, 100% { opacity: 0.6; transform: scale(1); }
    50%       { opacity: 1;   transform: scale(1.05); }
  }

  .cta-inner {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    background: linear-gradient(135deg, #b8860b 0%, #d4a017 40%, #f5c842 60%, #d4a017 80%, #8a6a0a 100%);
    background-size: 200% auto;
    color: #1a0e00;
    font-family: var(--font-title);
    font-size: clamp(0.95rem, 2.5vw, 1.1rem);
    font-weight: 700;
    letter-spacing: 0.18em;
    text-transform: uppercase;
    padding: 1rem 2.5rem;
    border-radius: var(--radius-md);
    border: 1px solid rgba(245,200,66,0.6);
    box-shadow:
      0 0 0 1px rgba(245,200,66,0.1),
      inset 0 1px 0 rgba(255,255,255,0.25),
      0 8px 32px rgba(0,0,0,0.5);
    transition: all 0.25s var(--ease-out);
    animation: shimmer-bg 3s linear infinite;
    position: relative;
  }

  @keyframes shimmer-bg {
    0%   { background-position: 0% center; }
    100% { background-position: 200% center; }
  }

  .cta-btn:hover .cta-inner {
    transform: translateY(-2px);
    box-shadow:
      0 0 0 1px rgba(245,200,66,0.3),
      inset 0 1px 0 rgba(255,255,255,0.3),
      0 12px 40px rgba(0,0,0,0.6),
      0 0 30px rgba(212,160,23,0.3);
  }

  .cta-btn:active .cta-inner {
    transform: translateY(0);
  }

  .cta-icon {
    font-size: 1.1rem;
  }

  .cta-arrow {
    font-size: 1.1rem;
    transition: transform 0.2s;
  }

  .cta-btn:hover .cta-arrow {
    transform: translateX(4px);
  }

  .cta-group {
    display: flex;
    gap: 1.25rem;
    align-items: center;
    justify-content: center;
    flex-wrap: wrap;
  }

  .campaign-cta .cta-inner {
    background: linear-gradient(135deg, #1e3c72 0%, #2a5298 50%, #3498db 100%);
    color: white;
    border-color: rgba(52, 152, 219, 0.6);
  }

  .campaign-cta .cta-glow {
    background: radial-gradient(ellipse, rgba(52, 152, 219, 0.4) 0%, transparent 70%);
  }

  .cta-subtext {
    font-size: 0.7rem;
    letter-spacing: 0.2em;
    text-transform: uppercase;
    color: rgba(232,213,163,0.25);
    font-family: var(--font-title);
  }

  /* ── Bottom fade ─────────────────────────────────────────────── */
  .bottom-fade {
    position: absolute;
    bottom: 0;
    left: 0;
    right: 0;
    height: 200px;
    background: linear-gradient(to top, #080810 0%, transparent 100%);
    pointer-events: none;
    z-index: 5;
  }

  /* ── Mobile ──────────────────────────────────────────────────── */
  @media (max-width: 600px) {
    .hero {
      padding-bottom: 10rem;
    }

    .title {
      flex-direction: column;
      gap: 0.25rem;
    }

    .title-divider {
      font-size: 1.5rem;
    }

    .lore-text br { display: none; }

    .cta-inner {
      padding: 0.85rem 1.75rem;
    }
  }
</style>
