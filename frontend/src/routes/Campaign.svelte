<script lang="ts">
  import { gs } from '../lib/gameState.svelte.js';
  import { auth } from '../lib/auth.svelte.js';
  import { CAMPAIGN_KINGDOMS, type KingdomSpec } from '../lib/campaignKingdoms.js';
  import CampaignMap from '../components/CampaignMap.svelte';

  // Peta 3D aktif kecuali WebGL gagal (fallback ke daftar kartu).
  let webglOk = $state(true);
  let freeOrbit = $state(false);
  let activeChapter = $state(0);
  let tourEl: HTMLElement | undefined = $state();

  let conqueredCount = $derived(gs.conqueredKingdoms.length);
  let progressPercent = $derived((conqueredCount / CAMPAIGN_KINGDOMS.length) * 100);

  // Bab tur: 0 = ikhtisar, 1..5 = kerajaan
  const CHAPTERS = [
    { id: 0, label: 'Ikhtisar Benua', short: '✦' },
    ...CAMPAIGN_KINGDOMS.map((k, i) => ({
      id: i + 1,
      label: k.aiKingdomName,
      short: `0${i + 1}`,
    })),
  ];

  // Floating ember particles for RPG atmosphere
  const embers = Array.from({ length: 16 }, (_, i) => ({
    id: i,
    x: Math.random() * 100,
    size: 1.5 + Math.random() * 2.5,
    delay: Math.random() * 10,
    duration: 8 + Math.random() * 12,
    drift: (Math.random() - 0.5) * 60,
    opacity: 0.2 + Math.random() * 0.4,
  }));

  function prefersReducedMotion() {
    return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function handleSelect(preset: KingdomSpec) {
    gs.startCampaignBattle(preset);
  }

  function scrollToChapter(index: number) {
    const el = document.getElementById(`chapter-${index}`);
    if (!el) return;
    el.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
  }

  // Klik penanda 3D: fokus ke bab kerajaan tsb. (keluar dari mode jelajah bila perlu)
  function handleMarkerSelect(i: number) {
    if (freeOrbit) {
      freeOrbit = false;
      requestAnimationFrame(() => scrollToChapter(i + 1));
    } else {
      scrollToChapter(i + 1);
    }
  }

  function handleMapFail() {
    webglOk = false;
    freeOrbit = false;
  }

  // Kunci scroll halaman selama mode jelajah bebas aktif
  $effect(() => {
    if (typeof document === 'undefined') return;
    const locked = freeOrbit && webglOk;
    document.documentElement.style.overflow = locked ? 'hidden' : '';
    document.body.style.overflow = locked ? 'hidden' : '';
    return () => {
      document.documentElement.style.overflow = '';
      document.body.style.overflow = '';
    };
  });

  // Bab aktif berdasarkan section yang melintasi tengah viewport
  $effect(() => {
    if (!webglOk || !tourEl) return;
    const sections = Array.from(tourEl.querySelectorAll<HTMLElement>('[data-chapter]'));
    if (!sections.length) return;

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const idx = Number((entry.target as HTMLElement).dataset.chapter);
            if (!Number.isNaN(idx)) activeChapter = idx;
          }
        }
      },
      { rootMargin: '-45% 0px -45% 0px', threshold: 0 }
    );
    sections.forEach((s) => io.observe(s));
    return () => io.disconnect();
  });
</script>

<svelte:window
  onkeydown={(e) => {
    if (e.key === 'Escape' && freeOrbit) freeOrbit = false;
  }}
/>

{#snippet emberLayer()}
  <div class="embers" aria-hidden="true">
    {#each embers as e (e.id)}
      <div
        class="ember"
        style="
          left: {e.x}%;
          width: {e.size}px; height: {e.size}px;
          animation-delay: {e.delay}s;
          animation-duration: {e.duration}s;
          --drift: {e.drift}px;
          opacity: {e.opacity};
        "
      ></div>
    {/each}
  </div>
{/snippet}

{#snippet progressPanel()}
  <div class="conquest-progress-panel">
    <div class="progress-info">
      <span class="prog-title">PROGRES PENAKLUKAN:</span>
      <span class="prog-val">{conqueredCount} / {CAMPAIGN_KINGDOMS.length} Kerajaan</span>
    </div>
    <div class="prog-track">
      <div class="prog-fill" style="width: {progressPercent}%"></div>
    </div>

    <!-- Progress gate: guests can play the campaign, but only an account
         keeps the progress. The wall appears here, never at game start. -->
    {#if !auth.isAuthenticated}
      <div class="guest-progress-gate">
        <div class="gate-copy">
          <span class="gate-title">Mode Tamu — progres belum tersimpan permanen</span>
          <span class="gate-sub">Masuk atau daftar untuk menyimpan progres penaklukanmu.</span>
        </div>
        <button
          type="button"
          class="gate-btn"
          onclick={() => auth.openAuth('login', 'progress')}
        >
          Masuk / Daftar
        </button>
      </div>
    {:else}
      <div class="saved-progress-note">
        <span aria-hidden="true">✓</span>
        <span>Progres tersimpan di perangkat ini untuk akunmu.</span>
      </div>
    {/if}

    {#if conqueredCount === CAMPAIGN_KINGDOMS.length}
      <div class="grand-title-badge">
        👑 GELAR SUPREMA: KAISAR RETORIKA ABADI 👑
      </div>
    {:else}
      <div class="prog-hint">
        Taklukkan seluruh kerajaan untuk meraih gelar tertinggi benua!
      </div>
    {/if}
  </div>
{/snippet}

<div class="campaign-page" class:exploring={freeOrbit} class:fallback={!webglOk}>
  <!-- ── 3D Map / Atmospheric Layers ── -->
  {#if webglOk}
    <CampaignMap bind:freeOrbit onSelect={handleMarkerSelect} onFail={handleMapFail} />
    <div class="atmo-layer vignette" aria-hidden="true"></div>
    {@render emberLayer()}
  {:else}
    <div class="atmo-layer fog-back" aria-hidden="true"></div>
    <div class="atmo-layer fog-mid" aria-hidden="true"></div>
    <div class="atmo-layer vignette" aria-hidden="true"></div>
    {@render emberLayer()}
  {/if}

  <!-- ── Top Bar ── -->
  <header class="top-bar">
    <button type="button" class="back-btn" onclick={() => gs.navigateTo('home')}>
      <span class="back-arrow">←</span>
      <span>Kembali ke Istana</span>
    </button>

    {#if webglOk}
      <div class="hud-progress" title="Progres penaklukan">
        <span class="hud-prog-label">PENAKLUKAN</span>
        <span class="hud-prog-val">{conqueredCount}/{CAMPAIGN_KINGDOMS.length}</span>
        <div class="hud-prog-track">
          <div class="hud-prog-fill" style="width: {progressPercent}%"></div>
        </div>
      </div>

      <button
        type="button"
        class="orbit-toggle"
        class:on={freeOrbit}
        aria-pressed={freeOrbit}
        onclick={() => (freeOrbit = !freeOrbit)}
      >
        {#if freeOrbit}
          <span aria-hidden="true">✕</span>
          <span>Kembali ke Tur</span>
        {:else}
          <span aria-hidden="true">🧭</span>
          <span>Jelajah Bebas</span>
        {/if}
      </button>
    {/if}
  </header>

  {#if webglOk}
    <!-- ── Chapter Rail ── -->
    <nav class="chapter-rail" aria-label="Bab peta penaklukan">
      {#each CHAPTERS as c (c.id)}
        <button
          type="button"
          class="rail-dot"
          class:active={activeChapter === c.id}
          aria-label={c.id === 0 ? 'Ikhtisar benua' : `Kerajaan ${c.label}`}
          aria-current={activeChapter === c.id ? 'step' : undefined}
          onclick={() => scrollToChapter(c.id)}
        >
          <span class="rail-num">{c.short}</span>
          <span class="rail-label">{c.label}</span>
        </button>
      {/each}
    </nav>

    {#if freeOrbit}
      <div class="orbit-hint" role="status">
        Seret untuk memutar · Gulir untuk zoom · Klik penanda kerajaan untuk membuka · Esc untuk keluar
      </div>
    {/if}

    <!-- ── Scroll Tour ── -->
    <main class="tour" bind:this={tourEl}>
      <section
        class="chapter overview-chapter"
        data-chapter="0"
        id="chapter-0"
        aria-label="Ikhtisar Benua Retorika"
      >
        <div class="overview-card">
          <div class="header-emblem" aria-hidden="true">🗺️</div>
          <h1>Peta Penaklukan <span class="shimmer-text">Benua Retorika</span></h1>
          <p class="header-lore">
            Taklukkan lima kerajaan penguasa argumen di benua ini. Buktikan bahwa logikamu adalah hukum tertinggi!
          </p>

          {@render progressPanel()}

          <button type="button" class="scroll-cue" onclick={() => scrollToChapter(1)}>
            <span>Gulir untuk menjelajahi benua</span>
            <span class="cue-arrow" aria-hidden="true">↓</span>
          </button>
        </div>
      </section>

      {#each CAMPAIGN_KINGDOMS as k, i (k.aiKingdomName)}
        {@const isConquered = gs.conqueredKingdoms.includes(k.aiKingdomName)}
        <section
          class="chapter kingdom-chapter"
          class:active={activeChapter === i + 1}
          data-chapter={i + 1}
          id={`chapter-${i + 1}`}
          style="--k-col: {k.aiColor}"
          aria-label={`Kerajaan ${k.aiKingdomName}`}
        >
          <article class="kingdom-card {isConquered ? 'conquered' : ''}">
            <div class="card-glow" aria-hidden="true"></div>

            <div class="card-top">
              <span class="k-num">#0{i + 1}</span>
              {#if isConquered}
                <span class="conquered-badge">👑 TERTAKLUK</span>
              {:else}
                <span class="unconquered-badge">⚔ SIAP DI-SERANG</span>
              {/if}
            </div>

            <h2 class="k-title" style="color: {k.aiColor}">{k.aiKingdomName}</h2>
            <span class="k-subtitle">{k.title}</span>

            <div class="k-topic-box">
              <span class="topic-lbl">📜 Topik Perang:</span>
              <p class="topic-txt">"{k.topic}"</p>
            </div>

            <p class="k-desc">{k.desc}</p>

            <button
              type="button"
              class="btn-attack {isConquered ? 'btn-revisit' : ''}"
              onclick={() => handleSelect(k)}
            >
              {#if isConquered}
                <span>👑 Serang Ulang (Tantang Kembali)</span>
              {:else}
                <span>⚔ Serang & Penaklukan Sekarang!</span>
              {/if}
            </button>
          </article>
        </section>
      {/each}
    </main>
  {:else}
    <!-- ── Fallback: daftar kartu tanpa WebGL ── -->
    <div class="fallback-wrap">
      <header class="campaign-header">
        <div class="header-emblem" aria-hidden="true">🗺️</div>
        <h1>Peta Penaklukan <span class="shimmer-text">Benua Retorika</span></h1>
        <p class="header-lore">
          Taklukkan lima kerajaan penguasa argumen di benua ini. Buktikan bahwa logikamu adalah hukum tertinggi!
        </p>
        {@render progressPanel()}
      </header>

      <hr class="gold-divider" />

      <div class="kingdoms-grid">
        {#each CAMPAIGN_KINGDOMS as k, i (k.aiKingdomName)}
          {@const isConquered = gs.conqueredKingdoms.includes(k.aiKingdomName)}
          <div
            class="kingdom-card {isConquered ? 'conquered' : ''}"
            style="--k-col: {k.aiColor}; animation-delay: {i * 100}ms;"
          >
            <div class="card-glow" aria-hidden="true"></div>

            <div class="card-top">
              <span class="k-num">#0{i + 1}</span>
              {#if isConquered}
                <span class="conquered-badge">👑 TERTAKLUK</span>
              {:else}
                <span class="unconquered-badge">⚔ SIAP DI-SERANG</span>
              {/if}
            </div>

            <h2 class="k-title" style="color: {k.aiColor}">{k.aiKingdomName}</h2>
            <span class="k-subtitle">{k.title}</span>

            <div class="k-topic-box">
              <span class="topic-lbl">📜 Topik Perang:</span>
              <p class="topic-txt">"{k.topic}"</p>
            </div>

            <p class="k-desc">{k.desc}</p>

            <button
              type="button"
              class="btn-attack {isConquered ? 'btn-revisit' : ''}"
              onclick={() => handleSelect(k)}
            >
              {#if isConquered}
                <span>👑 Serang Ulang (Tantang Kembali)</span>
              {:else}
                <span>⚔ Serang & Penaklukan Sekarang!</span>
              {/if}
            </button>
          </div>
        {/each}
      </div>
    </div>
  {/if}
</div>

<style>
  .campaign-page {
    min-height: 100vh;
    position: relative;
    overflow-x: hidden;
  }

  /* ── Atmospheric layers ── */
  .atmo-layer {
    position: fixed;
    inset: 0;
    pointer-events: none;
    z-index: 1;
  }

  .fog-back {
    background:
      radial-gradient(ellipse 85% 50% at 50% -10%, rgba(139, 26, 26, 0.18) 0%, transparent 65%),
      radial-gradient(ellipse 60% 40% at 15% 105%, rgba(231, 76, 60, 0.08) 0%, transparent 55%),
      radial-gradient(ellipse 60% 40% at 85% 105%, rgba(52, 152, 219, 0.08) 0%, transparent 55%);
    animation: fogDrift 22s ease-in-out infinite alternate;
  }

  .fog-mid {
    background: radial-gradient(ellipse 70% 35% at 50% 100%, rgba(245, 200, 66, 0.05) 0%, transparent 60%);
    animation: fogDrift 30s ease-in-out infinite alternate-reverse;
  }

  .vignette {
    background: radial-gradient(ellipse 100% 100% at 50% 50%, transparent 58%, rgba(5, 7, 13, 0.72) 100%);
  }

  @keyframes fogDrift {
    from { transform: scale(1) translateX(0); }
    to   { transform: scale(1.04) translateX(-1.5%); }
  }

  /* ── Embers ── */
  .embers {
    position: fixed;
    inset: 0;
    pointer-events: none;
    z-index: 2;
    overflow: hidden;
  }

  .ember {
    position: absolute;
    bottom: -10px;
    border-radius: 50%;
    background: radial-gradient(circle, #f5c842 0%, rgba(245, 120, 30, 0.6) 50%, transparent 70%);
    animation: emberRise var(--duration, 10s) ease-in infinite;
    animation-delay: var(--delay, 0s);
  }

  @keyframes emberRise {
    0%   { transform: translateY(0) translateX(0) scale(1); opacity: 0; }
    10%  { opacity: 1; }
    90%  { opacity: 0.6; }
    100% { transform: translateY(-110vh) translateX(var(--drift)) scale(0.3); opacity: 0; }
  }

  /* ── Top bar ── */
  .top-bar {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    z-index: 30;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    padding: 1rem 1.5rem;
    pointer-events: none;
    background: linear-gradient(180deg, rgba(5, 7, 13, 0.78) 0%, rgba(5, 7, 13, 0) 100%);
  }

  .top-bar > * {
    pointer-events: auto;
  }

  .back-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    background: rgba(10, 12, 22, 0.68);
    border: 1px solid rgba(245, 200, 66, 0.2);
    border-radius: 100px;
    color: rgba(232, 213, 163, 0.75);
    font-family: var(--font-title);
    font-size: 0.72rem;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    padding: 0.5rem 1.1rem;
    cursor: pointer;
    backdrop-filter: blur(8px);
    transition: all 0.25s var(--ease-out);
    flex-shrink: 0;
  }

  .back-btn:hover {
    color: var(--gold-bright);
    border-color: rgba(245, 200, 66, 0.5);
    background: rgba(245, 200, 66, 0.1);
  }

  .back-btn:focus-visible,
  .orbit-toggle:focus-visible,
  .rail-dot:focus-visible,
  .scroll-cue:focus-visible {
    outline: 2px solid var(--gold-bright);
    outline-offset: 2px;
  }

  .back-arrow { font-size: 1rem; transition: transform 0.2s; }
  .back-btn:hover .back-arrow { transform: translateX(-3px); }

  .hud-progress {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    background: rgba(10, 12, 22, 0.72);
    border: 1px solid rgba(245, 200, 66, 0.28);
    border-radius: 100px;
    padding: 0.42rem 0.95rem;
    backdrop-filter: blur(8px);
    font-family: var(--font-title);
    font-size: 0.66rem;
    letter-spacing: 0.1em;
    white-space: nowrap;
  }

  .hud-prog-label { color: rgba(232, 213, 163, 0.55); }
  .hud-prog-val { color: var(--gold-bright); font-weight: 700; letter-spacing: 0.06em; }

  .hud-prog-track {
    width: 84px;
    height: 6px;
    border-radius: 100px;
    background: rgba(255, 255, 255, 0.1);
    overflow: hidden;
  }

  .hud-prog-fill {
    height: 100%;
    border-radius: 100px;
    background: linear-gradient(90deg, #2ecc71, #f1c40f);
    transition: width 0.8s var(--ease-out);
  }

  .orbit-toggle {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    background: rgba(10, 12, 22, 0.72);
    border: 1px solid rgba(245, 200, 66, 0.42);
    border-radius: 100px;
    color: var(--gold-bright);
    font-family: var(--font-title);
    font-size: 0.68rem;
    font-weight: 700;
    letter-spacing: 0.09em;
    text-transform: uppercase;
    padding: 0.5rem 1.05rem;
    cursor: pointer;
    backdrop-filter: blur(8px);
    transition: all 0.25s var(--ease-out);
    white-space: nowrap;
    flex-shrink: 0;
  }

  .orbit-toggle:hover {
    background: rgba(245, 200, 66, 0.14);
    box-shadow: 0 0 18px rgba(245, 200, 66, 0.28);
  }

  .orbit-toggle.on {
    background: linear-gradient(135deg, #d4a017, #f5c842);
    border-color: rgba(245, 200, 66, 0.9);
    color: #1a0e00;
  }

  /* ── Chapter rail ── */
  .chapter-rail {
    position: fixed;
    left: 1.35rem;
    top: 50%;
    transform: translateY(-50%);
    z-index: 25;
    display: flex;
    flex-direction: column;
    gap: 0.55rem;
    transition: opacity 0.35s ease, transform 0.35s ease;
  }

  .exploring .chapter-rail {
    opacity: 0;
    pointer-events: none;
    transform: translateY(-50%) translateX(-12px);
  }

  .rail-dot {
    display: flex;
    align-items: center;
    gap: 0.65rem;
    background: none;
    border: none;
    padding: 0.15rem;
    cursor: pointer;
    color: rgba(232, 213, 163, 0.55);
    text-align: left;
  }

  .rail-num {
    width: 32px;
    height: 32px;
    flex-shrink: 0;
    display: grid;
    place-items: center;
    border-radius: 50%;
    border: 1px solid rgba(245, 200, 66, 0.3);
    background: rgba(10, 12, 22, 0.62);
    backdrop-filter: blur(6px);
    font-family: var(--font-title);
    font-size: 0.6rem;
    font-weight: 700;
    letter-spacing: 0.04em;
    transition: all 0.25s var(--ease-out);
  }

  .rail-label {
    font-family: var(--font-title);
    font-size: 0.6rem;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    opacity: 0;
    transform: translateX(-6px);
    transition: opacity 0.25s ease, transform 0.25s ease;
    white-space: nowrap;
    text-shadow: 0 1px 6px rgba(0, 0, 0, 0.9);
    pointer-events: none;
  }

  .rail-dot:hover .rail-label,
  .rail-dot:focus-visible .rail-label {
    opacity: 0.9;
    transform: none;
  }

  .rail-dot:hover .rail-num {
    border-color: rgba(245, 200, 66, 0.7);
    color: var(--gold-bright);
  }

  .rail-dot.active .rail-num {
    background: linear-gradient(135deg, #d4a017, #f5c842);
    border-color: #f5c842;
    color: #1a0e00;
    box-shadow: 0 0 14px rgba(245, 200, 66, 0.55);
  }

  .orbit-hint {
    position: fixed;
    left: 50%;
    bottom: 1.5rem;
    transform: translateX(-50%);
    z-index: 28;
    background: rgba(10, 12, 22, 0.82);
    border: 1px solid rgba(245, 200, 66, 0.32);
    border-radius: 100px;
    padding: 0.6rem 1.2rem;
    font-family: var(--font-title);
    font-size: 0.66rem;
    letter-spacing: 0.06em;
    color: rgba(232, 213, 163, 0.85);
    backdrop-filter: blur(8px);
    text-align: center;
    max-width: calc(100vw - 2rem);
    animation: hintIn 0.35s var(--ease-out) both;
  }

  @keyframes hintIn {
    from { opacity: 0; transform: translateX(-50%) translateY(8px); }
    to   { opacity: 1; transform: translateX(-50%) translateY(0); }
  }

  /* ── Scroll tour ── */
  .tour {
    position: relative;
    z-index: 5;
    pointer-events: none;
    transition: opacity 0.35s ease;
  }

  .exploring .tour {
    opacity: 0;
    pointer-events: none;
  }

  .chapter {
    position: relative;
    height: 100vh;
    height: 100svh;
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 5.25rem 1.5rem 2rem;
    box-sizing: border-box;
  }

  .overview-card {
    pointer-events: auto;
    max-width: 700px;
    width: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.7rem;
    text-align: center;
    max-height: calc(100svh - 7rem);
    overflow-y: auto;
    padding: 0.5rem 0.25rem 0.75rem;
    scrollbar-width: thin;
  }

  .overview-chapter h1 {
    margin: 0;
    font-size: clamp(1.9rem, 5vw, 3.2rem);
    letter-spacing: 0.05em;
    text-shadow: 0 2px 24px rgba(0, 0, 0, 0.85);
  }

  .header-emblem {
    font-size: 2.6rem;
    filter: drop-shadow(0 0 20px rgba(245, 200, 66, 0.5));
    animation: float-pulse 3s ease-in-out infinite;
  }

  @keyframes float-pulse {
    0%, 100% { transform: translateY(0); }
    50% { transform: translateY(-8px); }
  }

  .header-lore {
    font-family: var(--font-lore);
    font-size: clamp(0.95rem, 1.8vw, 1.1rem);
    color: rgba(232, 213, 163, 0.78);
    max-width: 650px;
    line-height: 1.6;
    margin: 0;
    text-shadow: 0 1px 8px rgba(0, 0, 0, 0.9);
  }

  .scroll-cue {
    margin-top: 0.35rem;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.25rem;
    background: none;
    border: none;
    color: rgba(245, 200, 66, 0.85);
    font-family: var(--font-title);
    font-size: 0.66rem;
    letter-spacing: 0.16em;
    text-transform: uppercase;
    cursor: pointer;
    padding: 0.5rem 1rem;
    border-radius: 100px;
    transition: color 0.25s;
  }

  .scroll-cue:hover { color: var(--gold-bright); }

  .cue-arrow {
    font-size: 1.05rem;
    animation: cueBounce 1.8s ease-in-out infinite;
  }

  @keyframes cueBounce {
    0%, 100% { transform: translateY(0); opacity: 0.6; }
    50% { transform: translateY(6px); opacity: 1; }
  }

  /* ── Progress panel ── */
  .conquest-progress-panel {
    width: 100%;
    max-width: 600px;
    background: linear-gradient(180deg, rgba(20, 22, 38, 0.88) 0%, rgba(12, 14, 24, 0.92) 100%);
    border: 1px solid rgba(245, 200, 66, 0.3);
    border-radius: var(--radius-md);
    padding: 1rem 1.5rem;
    margin-top: 0.5rem;
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.5);
    backdrop-filter: blur(10px);
    display: flex;
    flex-direction: column;
    gap: 8px;
    text-align: left;
  }

  .progress-info {
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-family: var(--font-title);
    font-size: 0.8rem;
  }

  .prog-title { color: rgba(232, 213, 163, 0.5); letter-spacing: 0.1em; }
  .prog-val   { font-weight: 700; color: var(--gold-bright); }

  .prog-track {
    width: 100%;
    height: 8px;
    background: rgba(255, 255, 255, 0.08);
    border-radius: 100px;
    overflow: hidden;
  }

  .prog-fill {
    height: 100%;
    background: linear-gradient(90deg, #2ecc71, #f1c40f);
    border-radius: 100px;
    transition: width 0.8s var(--ease-out);
  }

  .prog-hint {
    font-size: 0.75rem;
    font-family: var(--font-lore);
    color: rgba(232, 213, 163, 0.5);
    font-style: italic;
  }

  .guest-progress-gate {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.85rem;
    flex-wrap: wrap;
    margin-top: 4px;
    padding: 0.65rem 0.75rem 0.65rem 0.9rem;
    border-radius: 10px;
    background: rgba(245, 200, 66, 0.06);
    border: 1px solid rgba(245, 200, 66, 0.22);
    text-align: left;
  }

  .gate-copy {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 180px;
    flex: 1;
  }

  .gate-title {
    font-family: var(--font-title);
    font-size: 0.7rem;
    font-weight: 700;
    letter-spacing: 0.06em;
    color: var(--gold-bright);
  }

  .gate-sub {
    font-size: 0.74rem;
    line-height: 1.45;
    color: rgba(232, 213, 163, 0.65);
  }

  .gate-btn {
    flex-shrink: 0;
    padding: 0.48rem 0.95rem;
    border-radius: 100px;
    border: 1px solid rgba(245, 200, 66, 0.55);
    background: linear-gradient(135deg, #d4a017, #f5c842);
    color: #1a0e00;
    font-family: var(--font-title);
    font-size: 0.66rem;
    font-weight: 700;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    cursor: pointer;
    transition: transform 0.2s var(--ease-out), box-shadow 0.2s;
  }

  .gate-btn:hover {
    transform: translateY(-1px);
    box-shadow: 0 0 18px rgba(245, 200, 66, 0.35);
  }

  .gate-btn:focus-visible {
    outline: 2px solid var(--gold-bright);
    outline-offset: 2px;
  }

  .saved-progress-note {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    margin-top: 2px;
    font-size: 0.72rem;
    color: rgba(46, 204, 113, 0.85);
  }

  .grand-title-badge {
    font-family: var(--font-title);
    font-size: 0.85rem;
    font-weight: 700;
    color: #f5c842;
    background: rgba(245, 200, 66, 0.15);
    border: 1px solid rgba(245, 200, 66, 0.5);
    padding: 6px;
    border-radius: 4px;
    text-align: center;
    animation: title-pulse 1.5s ease-in-out infinite;
  }

  @keyframes title-pulse {
    0%, 100% { transform: scale(1); box-shadow: 0 0 10px rgba(245, 200, 66, 0.3); }
    50% { transform: scale(1.02); box-shadow: 0 0 20px rgba(245, 200, 66, 0.6); }
  }

  /* ── Kingdom chapter & card ── */
  .kingdom-chapter {
    justify-content: flex-end;
    padding-right: clamp(1.5rem, 5vw, 5.5rem);
    padding-left: 5.5rem;
  }

  .kingdom-card {
    pointer-events: auto;
    width: min(440px, 100%);
    max-height: calc(100svh - 7rem);
    overflow-y: auto;
    scrollbar-width: thin;
    background: linear-gradient(180deg, rgba(22, 23, 40, 0.92) 0%, rgba(12, 13, 23, 0.95) 100%);
    border: 1px solid rgba(255, 255, 255, 0.1);
    border-top: 4px solid var(--k-col);
    border-radius: var(--radius-lg);
    padding: 1.5rem;
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
    backdrop-filter: blur(12px);
    box-shadow: 0 18px 48px rgba(0, 0, 0, 0.6);
    opacity: 0.3;
    transform: translateY(26px) scale(0.97);
    transition:
      opacity 0.45s ease,
      transform 0.5s var(--ease-out),
      box-shadow 0.3s ease;
  }

  .kingdom-chapter.active .kingdom-card {
    opacity: 1;
    transform: translateY(0) scale(1);
  }

  .kingdom-chapter.active .kingdom-card:hover {
    transform: translateY(-4px);
    box-shadow:
      0 18px 48px rgba(0, 0, 0, 0.7),
      0 0 24px color-mix(in srgb, var(--k-col) 24%, transparent);
  }

  /* Scrollbar tidak perlu di tutup kartu/overview — scroll utama memandu tur. */
  .overview-card,
  .kingdom-card {
    scrollbar-width: none;
  }

  .overview-card::-webkit-scrollbar,
  .kingdom-card::-webkit-scrollbar {
    display: none;
  }

  .kingdom-card.conquered {
    border-color: rgba(46, 204, 113, 0.4);
    border-top-color: var(--k-col);
    background: linear-gradient(180deg, rgba(16, 32, 25, 0.92) 0%, rgba(10, 20, 16, 0.95) 100%);
  }

  .card-glow {
    position: absolute;
    inset: 0;
    pointer-events: none;
    background: radial-gradient(ellipse 80% 45% at 50% 0%, color-mix(in srgb, var(--k-col) 18%, transparent), transparent 70%);
  }

  .card-top {
    display: flex;
    justify-content: space-between;
    align-items: center;
    position: relative;
  }

  .k-num {
    font-family: var(--font-title);
    font-size: 0.8rem;
    color: rgba(232, 213, 163, 0.4);
  }

  .conquered-badge {
    font-family: var(--font-title);
    font-size: 0.65rem;
    font-weight: 700;
    padding: 2px 8px;
    border-radius: 4px;
    background: rgba(46, 204, 113, 0.2);
    border: 1px solid #2ecc71;
    color: #2ecc71;
  }

  .unconquered-badge {
    font-family: var(--font-title);
    font-size: 0.65rem;
    font-weight: 700;
    padding: 2px 8px;
    border-radius: 4px;
    background: rgba(231, 76, 60, 0.15);
    border: 1px solid rgba(231, 76, 60, 0.4);
    color: #e74c3c;
  }

  .k-title {
    font-size: 1.4rem;
    line-height: 1.2;
    margin: 0;
    position: relative;
    text-shadow: 0 1px 10px rgba(0, 0, 0, 0.7);
  }

  .k-subtitle {
    font-family: var(--font-lore);
    font-size: 0.9rem;
    color: rgba(232, 213, 163, 0.6);
    font-style: italic;
    margin-top: -4px;
    position: relative;
  }

  .k-topic-box {
    background: rgba(0, 0, 0, 0.4);
    border: 1px solid rgba(255, 255, 255, 0.08);
    border-left: 3px solid var(--k-col);
    padding: 0.75rem;
    border-radius: 6px;
    margin: 0.4rem 0;
    position: relative;
  }

  .topic-lbl {
    font-family: var(--font-title);
    font-size: 0.65rem;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--gold-bright);
    display: block;
    margin-bottom: 4px;
  }

  .topic-txt {
    font-family: var(--font-lore);
    font-size: 0.95rem;
    color: var(--parchment);
    line-height: 1.5;
    font-style: italic;
    margin: 0;
  }

  .k-desc {
    font-size: 0.85rem;
    color: rgba(232, 213, 163, 0.65);
    line-height: 1.6;
    flex: 1;
    margin: 0;
    position: relative;
  }

  .btn-attack {
    margin-top: 0.75rem;
    width: 100%;
    padding: 0.85rem 1rem;
    background: linear-gradient(135deg, #b8860a 0%, var(--gold-bright) 50%, #d4a017 100%);
    border: none;
    border-radius: var(--radius-md);
    font-family: var(--font-title);
    font-size: 0.85rem;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: #0a0a0f;
    cursor: pointer;
    transition: all 0.2s var(--ease-out);
    box-shadow: 0 4px 15px rgba(245, 200, 66, 0.2);
    position: relative;
  }

  .btn-attack:hover {
    transform: translateY(-2px);
    box-shadow: 0 6px 20px rgba(245, 200, 66, 0.4);
  }

  .btn-attack:focus-visible {
    outline: 2px solid var(--gold-bright);
    outline-offset: 2px;
  }

  .btn-revisit {
    background: linear-gradient(135deg, #27ae60 0%, #2ecc71 100%);
    color: white;
    box-shadow: 0 4px 15px rgba(46, 204, 113, 0.2);
  }

  .btn-revisit:hover {
    box-shadow: 0 6px 20px rgba(46, 204, 113, 0.4);
  }

  /* ── Fallback layout ── */
  .fallback-wrap {
    position: relative;
    z-index: 5;
    max-width: 1050px;
    width: 100%;
    margin: 0 auto;
    padding: 6rem 1.5rem 3rem;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 1.5rem;
  }

  .campaign-header {
    text-align: center;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.75rem;
  }

  .campaign-header h1 {
    margin: 0;
    font-size: clamp(2rem, 5vw, 3.2rem);
    letter-spacing: 0.05em;
  }

  .kingdoms-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
    gap: 1.5rem;
    margin-top: 0.5rem;
    width: 100%;
  }

  .kingdoms-grid .kingdom-card {
    width: auto;
    max-height: none;
    overflow: visible;
    opacity: 1;
    transform: none;
    backdrop-filter: none;
    margin: 0;
    animation: card-fade-up 0.5s var(--ease-out) both;
  }

  .kingdoms-grid .kingdom-card:hover {
    transform: translateY(-5px);
    box-shadow: 0 12px 36px rgba(0, 0, 0, 0.7), 0 0 20px color-mix(in srgb, var(--k-col) 20%, transparent);
  }

  @keyframes card-fade-up {
    from { opacity: 0; transform: translateY(20px); }
    to { opacity: 1; transform: translateY(0); }
  }

  /* ── Responsive ── */
  @media (max-width: 900px) {
    .kingdom-chapter {
      justify-content: center;
      padding: 5rem 1rem 1.5rem;
    }

    .kingdom-card {
      width: min(520px, 100%);
    }
  }

  @media (max-width: 768px) {
    .chapter-rail { display: none; }

    .top-bar { padding: 0.7rem 0.75rem; gap: 0.45rem; }

    .back-btn { padding: 0.42rem 0.8rem; font-size: 0.62rem; }
    .orbit-toggle { padding: 0.42rem 0.8rem; font-size: 0.6rem; }
    .hud-prog-label { display: none; }
    .hud-prog-track { width: 48px; }
    .hud-progress { padding: 0.38rem 0.7rem; gap: 0.4rem; }

    .chapter { padding: 4.5rem 0.85rem 1.25rem; }

    .kingdom-card {
      padding: 1.15rem;
      gap: 0.5rem;
      max-height: calc(100svh - 6rem);
    }

    .k-title { font-size: 1.25rem; }
    .k-desc { font-size: 0.82rem; line-height: 1.5; }
    .topic-txt { font-size: 0.88rem; }
    .btn-attack { padding: 0.75rem 0.9rem; font-size: 0.76rem; }

    .conquest-progress-panel { padding: 0.8rem 1rem; }
    .overview-chapter h1 { font-size: clamp(1.6rem, 7vw, 2.2rem); }
    .header-emblem { font-size: 2rem; }
    .orbit-hint { font-size: 0.58rem; padding: 0.5rem 0.85rem; }

    .fallback-wrap { padding: 5rem 0.85rem 2rem; }
    .kingdoms-grid { grid-template-columns: 1fr; gap: 1rem; }
  }

  @media (max-width: 420px) {
    .back-btn span:last-child { display: none; }
    .orbit-toggle span:last-child { display: none; }
  }

  @media (prefers-reduced-motion: reduce) {
    .header-emblem,
    .cue-arrow,
    .ember,
    .fog-back,
    .fog-mid,
    .grand-title-badge,
    .orbit-hint {
      animation: none !important;
    }

    .kingdom-card,
    .tour,
    .chapter-rail {
      transition: none !important;
    }
  }
</style>
