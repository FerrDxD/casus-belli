<script lang="ts">
  import { gs, type CampaignPreset } from '../lib/gameState.svelte.js';
  import { auth } from '../lib/auth.svelte.js';

  const CAMPAIGN_KINGDOMS: CampaignPreset[] = [
    {
      title: 'Benteng Solidaritas',
      aiKingdomName: 'Kerajaan Solidaritas',
      aiColor: '#2ecc71',
      topic: 'Media sosial membawa lebih banyak kerugian daripada manfaat bagi keutuhan sosial masyarakat',
      desc: 'Kerajaan yang menjunjung tinggi moralitas tradisional dan kebersamaan, menolak keras isolasi digital era modern.'
    },
    {
      title: 'Pusat Perdagangan Emas',
      aiKingdomName: 'Kesultanan Merkantil',
      aiColor: '#f39c12',
      topic: 'Cryptocurrency dan keuangan desentralisasi akan menggantikan total mata uang fiat dalam 20 tahun ke depan',
      desc: 'Para penguasa pasar bebas dan kapitalis radikal yang percaya bahwa emas digital adalah masa depan peradaban.'
    },
    {
      title: 'Benteng Masa Depan',
      aiKingdomName: 'Kekaisaran Tekno',
      aiColor: '#3498db',
      topic: 'Kecerdasan buatan (AI) akan menggantikan lebih banyak pekerjaan manusia daripada lapangan kerja baru yang diciptakannya',
      desc: 'Kekaisaran otomatisasi yang dipimpin oleh algoritma super cerdas, menganggap kerja manual manusia telah usang.'
    },
    {
      title: 'Suaka Alam Liar',
      aiKingdomName: 'Aliansi Ekologi',
      aiColor: '#16a085',
      topic: 'Energi nuklir adalah satu-satunya solusi nyata dan rasional untuk menghentikan krisis iklim global saat ini',
      desc: 'Para penjaga keselarasan alam yang berdebat sengit mengenai transisi energi dan kelangsungan hidup bumi.'
    },
    {
      title: 'Istana Hukum Mutlak',
      aiKingdomName: 'Tahta Suprema',
      aiColor: '#9b59b6',
      topic: 'Pendidikan universitas formal tidak lagi relevan dan efisien bagi generasi muda di era digital dan otomatisasi',
      desc: 'Tahta tertinggi para filsuf dan hakim agung yang menguji batas norma, pendidikan, dan hukum tertinggi benua.'
    }
  ];

  let conqueredCount = $derived(gs.conqueredKingdoms.length);
  let progressPercent = $derived((conqueredCount / CAMPAIGN_KINGDOMS.length) * 100);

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

  function handleSelect(preset: CampaignPreset) {
    gs.startCampaignBattle(preset);
  }
</script>

<div class="campaign-page">
  <!-- ── Atmospheric Layers ── -->
  <div class="atmo-layer fog-back" aria-hidden="true"></div>
  <div class="atmo-layer fog-mid"  aria-hidden="true"></div>
  <div class="atmo-layer vignette" aria-hidden="true"></div>

  <!-- ── Ember Particles ── -->
  <div class="embers" aria-hidden="true">
    {#each embers as e}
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

  <!-- ── Navigation Bar ── -->
  <button class="back-btn" onclick={() => gs.navigateTo('home')}>
    <span class="back-arrow">←</span>
    <span>Kembali ke Istana</span>
  </button>

  <div class="campaign-container">
    <!-- ── Header ── -->
    <header class="campaign-header">
      <div class="header-emblem">🗺️</div>
      <h1>Peta Penaklukan <span class="shimmer-text">Benua Retorika</span></h1>
      <p class="header-lore">
        Taklukkan lima kerajaan penguasa argumen di benua ini. Buktikan bahwa logikamu adalah hukum tertinggi!
      </p>

      <!-- Progress Banner -->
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
    </header>

    <hr class="gold-divider" />

    <!-- ── Kingdoms Grid / Interactive Map ── -->
    <div class="kingdoms-grid">
      {#each CAMPAIGN_KINGDOMS as k, i}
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
</div>

<style>
  .campaign-page {
    min-height: 100vh;
    padding: 2rem;
    display: flex;
    flex-direction: column;
    align-items: center;
    position: relative;
    overflow-x: hidden;
  }

  /* ── Atmospheric layers ── */
  .atmo-layer {
    position: fixed;
    inset: 0;
    pointer-events: none;
    z-index: 0;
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
    background: radial-gradient(ellipse 100% 100% at 50% 50%, transparent 55%, rgba(10, 10, 15, 0.8) 100%);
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
    z-index: 1;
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

  .back-btn {
    position: relative;
    z-index: 10;
    align-self: flex-start;
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    background: rgba(255, 255, 255, 0.04);
    border: 1px solid rgba(245, 200, 66, 0.2);
    border-radius: 100px;
    color: rgba(232, 213, 163, 0.65);
    font-family: var(--font-title);
    font-size: 0.75rem;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    padding: 0.5rem 1.25rem;
    cursor: pointer;
    transition: all 0.25s var(--ease-out);
    margin-bottom: 1rem;
  }

  .back-btn:hover {
    color: var(--gold-bright);
    border-color: rgba(245, 200, 66, 0.5);
    background: rgba(245, 200, 66, 0.08);
    transform: translateX(-3px);
  }

  .back-arrow { font-size: 1rem; transition: transform 0.2s; }
  .back-btn:hover .back-arrow { transform: translateX(-3px); }

  .campaign-container {
    max-width: 1050px;
    width: 100%;
    position: relative;
    z-index: 5;
    display: flex;
    flex-direction: column;
    gap: 1.5rem;
  }

  .campaign-header {
    text-align: center;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.75rem;
  }

  .header-emblem {
    font-size: 3rem;
    filter: drop-shadow(0 0 20px rgba(245, 200, 66, 0.5));
    animation: float-pulse 3s ease-in-out infinite;
  }

  @keyframes float-pulse {
    0%, 100% { transform: translateY(0); }
    50% { transform: translateY(-8px); }
  }

  .campaign-header h1 {
    font-size: clamp(2rem, 5vw, 3.2rem);
    letter-spacing: 0.05em;
  }

  .header-lore {
    font-family: var(--font-lore);
    font-size: 1.1rem;
    color: rgba(232, 213, 163, 0.7);
    max-width: 650px;
    line-height: 1.6;
  }

  .conquest-progress-panel {
    width: 100%;
    max-width: 600px;
    background: linear-gradient(180deg, rgba(28, 28, 46, 0.95) 0%, rgba(18, 18, 30, 0.95) 100%);
    border: 1px solid rgba(245, 200, 66, 0.3);
    border-radius: var(--radius-md);
    padding: 1rem 1.5rem;
    margin-top: 0.75rem;
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.5);
    display: flex;
    flex-direction: column;
    gap: 8px;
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
    animation: title-pulse 1.5s ease-in-out infinite;
  }

  @keyframes title-pulse {
    0%, 100% { transform: scale(1); box-shadow: 0 0 10px rgba(245, 200, 66, 0.3); }
    50% { transform: scale(1.02); box-shadow: 0 0 20px rgba(245, 200, 66, 0.6); }
  }

  /* ── Grid ── */
  .kingdoms-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
    gap: 1.5rem;
    margin-top: 1rem;
  }

  .kingdom-card {
    background: linear-gradient(180deg, rgba(24, 24, 40, 0.9) 0%, rgba(14, 14, 24, 0.95) 100%);
    border: 1px solid rgba(255, 255, 255, 0.1);
    border-top: 4px solid var(--k-col);
    border-radius: var(--radius-lg);
    padding: 1.5rem;
    position: relative;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
    transition: transform 0.3s var(--ease-out), box-shadow 0.3s;
    animation: card-fade-up 0.5s var(--ease-out) both;
  }

  @keyframes card-fade-up {
    from { opacity: 0; transform: translateY(20px); }
    to { opacity: 1; transform: translateY(0); }
  }

  .kingdom-card:hover {
    transform: translateY(-5px);
    box-shadow: 0 12px 36px rgba(0, 0, 0, 0.7), 0 0 20px color-mix(in srgb, var(--k-col) 20%, transparent);
  }

  .kingdom-card.conquered {
    border-color: rgba(46, 204, 113, 0.4);
    background: linear-gradient(180deg, rgba(20, 36, 28, 0.9) 0%, rgba(12, 22, 18, 0.95) 100%);
  }

  .card-top {
    display: flex;
    justify-content: space-between;
    align-items: center;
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
  }

  .k-subtitle {
    font-family: var(--font-lore);
    font-size: 0.9rem;
    color: rgba(232, 213, 163, 0.6);
    font-style: italic;
    margin-top: -4px;
  }

  .k-topic-box {
    background: rgba(0, 0, 0, 0.4);
    border: 1px solid rgba(255, 255, 255, 0.08);
    border-left: 3px solid var(--k-col);
    padding: 0.75rem;
    border-radius: 6px;
    margin: 0.4rem 0;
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
  }

  .btn-attack:hover {
    transform: translateY(-2px);
    box-shadow: 0 6px 20px rgba(245, 200, 66, 0.4);
  }

  .btn-revisit {
    background: linear-gradient(135deg, #27ae60 0%, #2ecc71 100%);
    color: white;
    box-shadow: 0 4px 15px rgba(46, 204, 113, 0.2);
  }

  .btn-revisit:hover {
    box-shadow: 0 6px 20px rgba(46, 204, 113, 0.4);
  }

  @media (max-width: 600px) {
    .campaign-page { padding: 1.25rem 0.75rem; }
    .kingdoms-grid { grid-template-columns: 1fr; gap: 1rem; }
    .k-title { font-size: 1.25rem; }
    .btn-attack { padding: 0.75rem 1rem; font-size: 0.8rem; }
  }
</style>
