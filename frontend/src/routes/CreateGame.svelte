<script lang="ts">
  import { api } from '../lib/api.js';
  import type { Game, KingdomState } from '../lib/api.js';
  import { gs } from '../lib/gameState.svelte.js';
  import SideSpin from '../components/SideSpin.svelte';

  const KINGDOM_COLORS = [
    { name: 'Crimson', value: '#e74c3c' },
    { name: 'Cobalt', value: '#3498db' },
    { name: 'Emerald', value: '#2ecc71' },
    { name: 'Amethyst', value: '#9b59b6' },
    { name: 'Amber', value: '#f39c12' },
    { name: 'Slate', value: '#607d8b' },
  ];

  const TOPIC_SUGGESTIONS = [
    'Social media membawa lebih banyak kerugian daripada manfaat bagi masyarakat',
    'Pekerjaan jarak jauh (remote work) harus menjadi standar baru dunia kerja',
    'Kecerdasan buatan akan menggantikan lebih banyak pekerjaan daripada yang diciptakannya',
    'Energi nuklir adalah solusi terbaik untuk krisis iklim',
    'Pendidikan universitas tidak lagi relevan di era digital',
    'Cryptocurrency akan menggantikan mata uang fiat dalam 20 tahun',
  ];

  let topic = $state(gs.campaignPreset?.topic || '');
  let kingdomName = $state('');
  let aiKingdomName = $state(gs.campaignPreset?.aiKingdomName || 'Kekaisaran Umbra');
  let myColor = $state('#e74c3c');
  let aiColor = $state(gs.campaignPreset?.aiColor || '#3498db');
  let maxRounds = $state(10);
  let loading = $state(false);
  let error = $state('');

  // Created match waiting on the pre-battle side spin. The game only opens
  // after the player has seen their rolled side and confirmed.
  let pendingMatch = $state<{
    game: Game;
    kingdoms: KingdomState[];
    myPlayerId: string;
  } | null>(null);

  function enterBattle() {
    if (!pendingMatch) return;
    const { game, kingdoms, myPlayerId } = pendingMatch;
    pendingMatch = null;
    gs.initGame(game, kingdoms, myPlayerId);
  }

  // Ember particles same as Home
  const embers = Array.from({ length: 16 }, (_, i) => ({
    id: i,
    x: Math.random() * 100,
    size: 1.5 + Math.random() * 2.5,
    delay: Math.random() * 10,
    duration: 7 + Math.random() * 12,
    drift: (Math.random() - 0.5) * 50,
    opacity: 0.2 + Math.random() * 0.4,
  }));

  function useSuggestion(s: string) { topic = s; }

  async function startGame() {
    if (!topic.trim()) { error = 'Topik tidak boleh kosong'; return; }
    if (topic.trim().split(' ').length < 3) { error = 'Topik terlalu pendek'; return; }
    if (!kingdomName.trim()) { error = 'Nama kerajaan tidak boleh kosong'; return; }

    loading = true;
    error = '';
    try {
      const res = await api.createGame({
        topic: topic.trim(),
        player1KingdomName: kingdomName.trim(),
        player2KingdomName: aiKingdomName.trim() || 'Kekaisaran Umbra',
        player1KingdomColor: myColor,
        player2KingdomColor: aiColor,
        mode: 'pvai',
        maxRounds,
      });

      // The create response already includes both kingdoms; only fall back to
      // GET /api/games/:id for older backends that do not return them yet.
      let game = res.game;
      let kingdoms = res.kingdoms;
      if (!kingdoms || kingdoms.length === 0) {
        const stateRes = await api.getGame(res.game.id);
        game = stateRes.game;
        kingdoms = stateRes.kingdoms;
      }
      // Show the spin first. gs.initGame runs from enterBattle() once the
      // player has seen the server-assigned side and pressed the button.
      pendingMatch = { game, kingdoms, myPlayerId: res.player1Id };
    } catch (e: unknown) {
      error = e instanceof Error ? e.message : 'Failed to create game';
    } finally {
      loading = false;
    }
  }

  // Bab surat yang ter-reveal saat masuk viewport (dynamic scroll reveal)
  let revealedChapters: Record<number, boolean> = $state({});

  $effect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const sections = Array.from(document.querySelectorAll<HTMLElement>('[data-chapter]'));
    if (!sections.length) return;
    const io = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          const idx = Number((entry.target as HTMLElement).dataset.chapter);
          if (!Number.isNaN(idx)) {
            revealedChapters = { ...revealedChapters, [idx]: true };
          }
        }
      }
    }, { rootMargin: '-45% 0px -45% 0px' });
    sections.forEach((s) => io.observe(s));
    return () => io.disconnect();
  });
</script>

<div class="create-page">

  <!-- ── Atmospheric layers (same as Home) ── -->
  <div class="atmo-layer fog-back"  aria-hidden="true"></div>
  <div class="atmo-layer fog-mid"   aria-hidden="true"></div>
  <div class="atmo-layer vignette"  aria-hidden="true"></div>

  <!-- ── Ember particles ── -->
  <div class="embers" aria-hidden="true">
    {#each embers as e}
      <div
        class="ember"
        style="
          left:{e.x}%;
          width:{e.size}px; height:{e.size}px;
          animation-delay:{e.delay}s;
          animation-duration:{e.duration}s;
          --drift:{e.drift}px;
          opacity:{e.opacity};
        "
      ></div>
    {/each}
  </div>

  <!-- ── Back button ── -->
  <button class="back-btn" onclick={() => gs.navigateTo('home')}>
    <span class="back-arrow">←</span>
    <span>Kembali ke Istana</span>
  </button>

  <!-- ── Main scroll container ── -->
  <div class="scroll-wrapper">

    <!-- Ornate corner decorations -->
    <div class="corner corner-tl" aria-hidden="true"></div>
    <div class="corner corner-tr" aria-hidden="true"></div>
    <div class="corner corner-bl" aria-hidden="true"></div>
    <div class="corner corner-br" aria-hidden="true"></div>

    <!-- ── Bab 0: Surat Pengantar ── -->
    <section class="letter-page" data-chapter="0" class:revealed={revealedChapters[0]}>
      <div class="letter-seal" aria-hidden="true"></div>
      <div class="letter-chapter-label">BAB 00 — SURAT PENGANTAR</div>
      <header class="scroll-header">
      <div class="header-emblem" aria-hidden="true">⚔</div>
      <div class="header-ornament" aria-hidden="true">
        <span class="ornament-line"></span>
        <span class="ornament-diamond">◆</span>
        <span class="ornament-line"></span>
      </div>
      {#if gs.campaignPreset}
        <h1>Persiapan Menaklukan <span class="shimmer-text">{gs.campaignPreset.aiKingdomName}</span></h1>
        <p class="header-lore">
          Topik sengketa dan musuh telah ditentukan oleh takdir kampanye.<br/>
          <em>Siapkan nama kerajaanmu dan tabuh genderang perang!</em>
        </p>
      {:else}
        <h1>Tentukan <span class="shimmer-text">Medan Perang</span></h1>
        <p class="header-lore">
          Pilih topik debat dan namai kerajaanmu.<br/>
          <em>Argumenmu akan menjadi senjata yang menentukan nasib bangsa.</em>
        </p>
      {/if}
      <div class="header-ornament" aria-hidden="true">
        <span class="ornament-line"></span>
        <span class="ornament-diamond">◆</span>
        <span class="ornament-line"></span>
      </div>
      </header>
    </section>

    <!-- ── Bab 1: Dekret Topik Perang ── -->
    <section class="letter-page" data-chapter="1" class:revealed={revealedChapters[1]}>
      <div class="letter-seal" aria-hidden="true"></div>
      <div class="letter-chapter-label">BAB 01 — DEKRET TOPIK PERANG</div>
      <section class="form-section" id="topic-section">
      <div class="section-eyebrow">
        <span class="eyebrow-icon">📜</span>
        <span class="eyebrow-text">Dekret Perang {gs.campaignPreset ? '(Topik Resmi Kampanye)' : ''}</span>
        <span class="eyebrow-line"></span>
      </div>
      <label class="rpg-label" for="topic-input">
        Topik Debat
        {#if gs.campaignPreset}
          <span class="locked-badge">🔒 TIDAK DAPAT DIUBAH</span>
        {/if}
      </label>
      <div class="textarea-wrapper">
        <textarea
          id="topic-input"
          bind:value={topic}
          placeholder="Tulis topik debat yang akan menjadi medan pertempuran sengit..."
          rows={3}
          disabled={!!gs.campaignPreset}
        ></textarea>
        <div class="textarea-glow" aria-hidden="true"></div>
      </div>

      {#if !gs.campaignPreset}
        <div class="suggestions-block">
          <span class="suggestions-header">
            <span class="suggestions-icon">🗺</span> Gulir Topik Pilihan
          </span>
          <div class="suggestion-chips">
            {#each TOPIC_SUGGESTIONS as s}
              <button
                class="chip {topic === s ? 'chip-active' : ''}"
                onclick={() => useSuggestion(s)}
              >
                {s}
              </button>
            {/each}
          </div>
        </div>
      {/if}
      </section>
    </section>

    <!-- ── Bab 2: Lambang Dua Kerajaan ── -->
    <section class="letter-page" data-chapter="2" class:revealed={revealedChapters[2]}>
      <div class="letter-seal" aria-hidden="true"></div>
      <div class="letter-chapter-label">BAB 02 — LAMBAH DUA KERAJAAN</div>
      <section class="form-section kingdoms-section">
      <div class="section-eyebrow">
        <span class="eyebrow-icon">🏰</span>
        <span class="eyebrow-text">Dua Kerajaan</span>
        <span class="eyebrow-line"></span>
      </div>

      <div class="kingdoms-arena">

        <!-- Player Kingdom -->
        <div class="kingdom-card player-side" style="--k-color:{myColor}">
          <div class="kingdom-badge">
            <div class="badge-icon">👑</div>
            <div class="badge-info">
              <span class="badge-title">Kerajaanmu</span>
              <span class="badge-sub">Sang Pemimpin</span>
            </div>
          </div>
          <div class="kingdom-flag" aria-hidden="true">
            <svg viewBox="0 0 40 60" xmlns="http://www.w3.org/2000/svg">
              <line x1="4" y1="0" x2="4" y2="58" stroke="var(--k-color)" stroke-width="2" opacity="0.6"/>
              <polygon points="4,4 32,16 4,28" fill="var(--k-color)" opacity="0.85"/>
            </svg>
          </div>

          <label class="rpg-label" for="my-kingdom-name">Nama Kerajaan</label>
          <div class="input-wrapper">
            <input
              id="my-kingdom-name"
              type="text"
              bind:value={kingdomName}
              placeholder="Kerajaan Emas..."
              maxlength={30}
            />
            <div class="input-accent" style="background:var(--k-color)"></div>
          </div>

          <label class="rpg-label" for="my-color-grid">Lambang Warna</label>
          <div class="color-grid" id="my-color-grid">
            {#each KINGDOM_COLORS as c}
              <button
                class="color-swatch {myColor === c.value && c.value !== aiColor ? 'active' : ''}"
                style="--sw:{c.value}"
                onclick={() => myColor = c.value}
                title={c.name}
                disabled={aiColor === c.value}
                aria-label={c.name}
              >
                {#if myColor === c.value && c.value !== aiColor}
                  <span class="swatch-check">✓</span>
                {/if}
              </button>
            {/each}
          </div>
        </div>

        <!-- VS Divider -->
        <div class="vs-arena" aria-hidden="true">
          <div class="vs-lightning top"></div>
          <div class="vs-circle">
            <span class="vs-text">VS</span>
          </div>
          <div class="vs-lightning bottom"></div>
        </div>

        <!-- AI Kingdom -->
        <div class="kingdom-card ai-side" style="--k-color:{aiColor}">
          <div class="kingdom-badge">
            <div class="badge-icon">🤖</div>
            <div class="badge-info">
              <span class="badge-title">Kerajaan AI</span>
              <span class="badge-sub">Musuh Abadi</span>
            </div>
          </div>
          <div class="kingdom-flag" aria-hidden="true">
            <svg viewBox="0 0 40 60" xmlns="http://www.w3.org/2000/svg">
              <line x1="36" y1="0" x2="36" y2="58" stroke="var(--k-color)" stroke-width="2" opacity="0.6"/>
              <polygon points="36,4 8,16 36,28" fill="var(--k-color)" opacity="0.85"/>
            </svg>
          </div>

          <label class="rpg-label" for="ai-kingdom-name">
            Nama Kerajaan AI
            {#if gs.campaignPreset}
              <span class="locked-badge">🔒 LAWAN RESMI</span>
            {/if}
          </label>
          <div class="input-wrapper">
            <input
              id="ai-kingdom-name"
              type="text"
              bind:value={aiKingdomName}
              placeholder="Kekaisaran Umbra..."
              maxlength={30}
              disabled={!!gs.campaignPreset}
            />
            <div class="input-accent" style="background:var(--k-color)"></div>
          </div>

          <label class="rpg-label" for="ai-color-grid">Lambang Warna</label>
          <div class="color-grid" id="ai-color-grid">
            {#each KINGDOM_COLORS as c}
              <button
                class="color-swatch {aiColor === c.value && c.value !== myColor ? 'active' : ''}"
                style="--sw:{c.value}"
                onclick={() => aiColor = c.value}
                title={c.name}
                disabled={myColor === c.value || !!gs.campaignPreset}
                aria-label={c.name}
              >
                {#if aiColor === c.value && c.value !== myColor}
                  <span class="swatch-check">✓</span>
                {/if}
              </button>
            {/each}
          </div>
        </div>

      </div>
      </section>
    </section>

    <!-- ── Bab 3: Dekret Panjang Kampanye ── -->
    <section class="letter-page" data-chapter="3" class:revealed={revealedChapters[3]}>
      <div class="letter-seal" aria-hidden="true"></div>
      <div class="letter-chapter-label">BAB 03 — DEKRET PANJANG KAMPANYE</div>
      <section class="form-section">
      <div class="section-eyebrow">
        <span class="eyebrow-icon">⏳</span>
        <span class="eyebrow-text">Panjang Kampanye {gs.campaignPreset ? '(Resmi 10 Ronde)' : ''}</span>
        <span class="eyebrow-line"></span>
      </div>

      <div class="rounds-display">
        <div class="rounds-number">
          <span class="rounds-value shimmer-text">{maxRounds}</span>
          <span class="rounds-unit">Ronde</span>
        </div>
        <div class="rounds-descriptor">
          {#if maxRounds <= 6}
            <span class="rounds-tag short">⚡ Blitzkrieg — Cepat & Brutal</span>
          {:else if maxRounds <= 12}
            <span class="rounds-tag medium">⚔ Pertempuran Epik</span>
          {:else}
            <span class="rounds-tag long">🏰 Perang Panjang — Ujian Stamina</span>
          {/if}
        </div>
      </div>

      <div class="slider-track-wrapper">
        <span class="slider-label-end">4</span>
        <div class="rpg-slider-wrapper">
          <input
            id="max-rounds"
            type="range"
            min={4}
            max={20}
            step={2}
            bind:value={maxRounds}
            disabled={!!gs.campaignPreset}
            style="--progress:{(maxRounds - 4) / 16 * 100}%"
          />
        </div>
        <span class="slider-label-end">20</span>
      </div>
      </section>
    </section>

    <!-- ── Bab 4: Tanda Tangan ── -->
    <section class="letter-page" data-chapter="4" class:revealed={revealedChapters[4]}>
      <div class="letter-seal" aria-hidden="true"></div>
      <div class="letter-chapter-label">BAB 04 — TANDA TANGAN</div>
      {#if error}
        <div class="error-banner" role="alert">
          <span class="error-icon">⚠</span>
          <span>{error}</span>
        </div>
      {/if}

      <!-- ── CTA ── -->
      <div class="cta-wrapper">
        <div class="cta-aura" aria-hidden="true"></div>
        <button
          id="btn-create-game"
          class="btn-war {loading ? 'btn-war-loading' : ''}"
          onclick={startGame}
          disabled={loading}
        >
          {#if loading}
            <span class="war-spinner"></span>
            <span class="war-text">Menyiapkan Medan Perang...</span>
          {:else}
            <span class="war-icon">⚔</span>
            <span class="war-text">Mulai Perang!</span>
            <span class="war-icon">⚔</span>
          {/if}
        </button>
        <p class="cta-footnote">
          Sekali genderang ditabuh, tidak ada jalan kembali.
        </p>
      </div>
    </section>

  </div><!-- end scroll-wrapper -->

  {#if pendingMatch}
    {#key pendingMatch.game.id}
      <SideSpin
        assigned={pendingMatch.game.player1Position === 'contra' ? 'contra' : 'pro'}
        myKingdomName={pendingMatch.game.player1KingdomName}
        opponentKingdomName={pendingMatch.game.player2KingdomName}
        myColor={pendingMatch.game.player1KingdomColor}
        aiColor={pendingMatch.game.player2KingdomColor}
        onConfirm={enterBattle}
      />
    {/key}
  {/if}
</div>

<style>
  /* ── Page shell ── */
  .create-page {
    min-height: 100vh;
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 1.5rem 1.5rem 4rem;
    position: relative;
    overflow-x: hidden;
  }

  /* ── Atmospheric layers (mirrors Home) ── */
  .atmo-layer {
    position: fixed;
    inset: 0;
    pointer-events: none;
    z-index: 0;
  }

  .fog-back {
    background:
      radial-gradient(ellipse 90% 55% at 50% -10%, rgba(139,26,26,0.18) 0%, transparent 65%),
      radial-gradient(ellipse 60% 40% at 15% 110%, rgba(231,76,60,0.06) 0%, transparent 55%),
      radial-gradient(ellipse 60% 40% at 85% 110%, rgba(52,152,219,0.06) 0%, transparent 55%);
    animation: fogDrift 20s ease-in-out infinite alternate;
  }

  .fog-mid {
    background:
      radial-gradient(ellipse 70% 35% at 50% 105%, rgba(245,200,66,0.05) 0%, transparent 60%);
    animation: fogDrift 28s ease-in-out infinite alternate-reverse;
  }

  .vignette {
    background: radial-gradient(ellipse 100% 100% at 50% 50%, transparent 50%, rgba(10,10,15,0.7) 100%);
  }

  @keyframes fogDrift {
    from { transform: scale(1) translateX(0); }
    to   { transform: scale(1.05) translateX(-2%); }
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
    background: radial-gradient(circle, #f5c842 0%, rgba(245,120,30,0.6) 50%, transparent 70%);
    animation: emberRise var(--duration, 10s) ease-in infinite;
    animation-delay: var(--delay, 0s);
  }

  @keyframes emberRise {
    0%   { transform: translateY(0)   translateX(0) scale(1);   opacity: 0; }
    10%  { opacity: 1; }
    90%  { opacity: 0.6; }
    100% { transform: translateY(-110vh) translateX(var(--drift)) scale(0.3); opacity: 0; }
  }

  /* ── Back button ── */
  .back-btn {
    position: relative;
    z-index: 10;
    align-self: flex-start;
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    background: rgba(255,255,255,0.04);
    border: 1px solid rgba(245,200,66,0.15);
    border-radius: 100px;
    color: rgba(232,213,163,0.55);
    font-family: var(--font-title);
    font-size: 0.72rem;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    cursor: pointer;
    padding: 0.45rem 1rem;
    transition: all 0.25s var(--ease-out);
    margin-bottom: 1.5rem;
  }

  .back-btn:hover {
    color: var(--gold-bright);
    border-color: rgba(245,200,66,0.4);
    background: rgba(245,200,66,0.06);
    transform: translateX(-2px);
  }

  .back-arrow {
    font-size: 1rem;
    line-height: 1;
    display: inline-block;
    transition: transform 0.2s;
  }

  .back-btn:hover .back-arrow { transform: translateX(-3px); }

  /* ── Scroll (parchment) wrapper ── */
  .scroll-wrapper {
    position: relative;
    z-index: 5;
    max-width: 760px;
    width: 100%;
    background:
      linear-gradient(180deg,
        rgba(28,28,46,0.97) 0%,
        rgba(20,20,34,0.99) 60%,
        rgba(15,15,26,0.99) 100%
      );
    border: 1px solid rgba(245,200,66,0.18);
    border-radius: 4px;
    padding: 3rem 2.5rem;
    box-shadow:
      0 0 0 1px rgba(0,0,0,0.6),
      0 0 60px rgba(245,200,66,0.05),
      0 40px 80px rgba(0,0,0,0.7),
      inset 0 1px 0 rgba(245,200,66,0.12);
  }

  /* Ornate corners */
  .corner {
    position: absolute;
    width: 28px;
    height: 28px;
    pointer-events: none;
  }

  .corner::before,
  .corner::after {
    content: '';
    position: absolute;
    background: rgba(245,200,66,0.5);
  }

  .corner::before { width: 100%; height: 2px; top: 0; }
  .corner::after  { width: 2px; height: 100%; top: 0; }

  .corner-tl { top: -1px; left: -1px; }
  .corner-tr { top: -1px; right: -1px; transform: scaleX(-1); }
  .corner-bl { bottom: -1px; left: -1px; transform: scaleY(-1); }
  .corner-br { bottom: -1px; right: -1px; transform: scale(-1); }

  /* ── Header ── */
  .scroll-header {
    text-align: center;
    margin-bottom: 2.5rem;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.75rem;
  }

  .header-emblem {
    font-size: 2.5rem;
    filter: drop-shadow(0 0 20px rgba(245,200,66,0.5));
    animation: floatEmblem 3s ease-in-out infinite;
  }

  @keyframes floatEmblem {
    0%,100% { transform: translateY(0) rotate(-3deg); }
    50%      { transform: translateY(-6px) rotate(3deg); }
  }

  .scroll-header h1 {
    font-size: clamp(1.8rem, 4.5vw, 3rem);
    letter-spacing: 0.06em;
    line-height: 1.1;
  }

  .header-lore {
    font-family: var(--font-lore);
    font-size: 1.05rem;
    color: rgba(232,213,163,0.55);
    line-height: 1.7;
  }

  .header-lore em { color: rgba(232,213,163,0.75); font-style: italic; }

  /* Ornament row */
  .header-ornament {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    width: 100%;
    max-width: 300px;
  }

  .ornament-line {
    flex: 1;
    height: 1px;
    background: linear-gradient(90deg, transparent, rgba(245,200,66,0.35), transparent);
  }

  .ornament-diamond {
    font-size: 0.6rem;
    color: rgba(245,200,66,0.5);
  }

  /* ── Section layout ── */
  .form-section { margin-bottom: 2.25rem; }

  .section-eyebrow {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    margin-bottom: 1.2rem;
  }

  .eyebrow-icon { font-size: 1rem; }

  .eyebrow-text {
    font-family: var(--font-title);
    font-size: 0.68rem;
    letter-spacing: 0.18em;
    text-transform: uppercase;
    color: var(--gold-bright);
    white-space: nowrap;
  }

  .eyebrow-line {
    flex: 1;
    height: 1px;
    background: linear-gradient(90deg, rgba(245,200,66,0.25), transparent);
  }

  /* ── Labels ── */
  .rpg-label {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-family: var(--font-title);
    font-size: 0.65rem;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    color: rgba(232,213,163,0.45);
    margin-bottom: 0.45rem;
    margin-top: 0.85rem;
  }

  .locked-badge {
    background: rgba(231, 76, 60, 0.15);
    border: 1px solid rgba(231, 76, 60, 0.4);
    color: #e74c3c;
    padding: 2px 8px;
    border-radius: 100px;
    font-size: 0.6rem;
    letter-spacing: 0.05em;
  }

  /* ── Textarea ── */
  .textarea-wrapper { position: relative; }

  .textarea-wrapper textarea {
    background: rgba(10,10,20,0.7);
    border: 1px solid rgba(245,200,66,0.12);
    border-radius: var(--radius-md);
    padding: 0.9rem 1rem;
    color: var(--parchment);
    font-family: var(--font-lore);
    font-size: 1.05rem;
    line-height: 1.6;
    width: 100%;
    resize: vertical;
    outline: none;
    transition: border-color 0.2s, box-shadow 0.2s;
  }

  .textarea-wrapper textarea:disabled, input:disabled {
    opacity: 0.55;
    cursor: not-allowed;
    background: rgba(5, 5, 10, 0.8) !important;
    border-color: rgba(255, 255, 255, 0.08) !important;
    color: rgba(232, 213, 163, 0.6) !important;
  }

  .textarea-wrapper textarea:focus {
    border-color: rgba(245,200,66,0.4);
    box-shadow: 0 0 0 3px rgba(245,200,66,0.07), 0 0 20px rgba(245,200,66,0.04);
  }

  .textarea-glow {
    position: absolute;
    inset: 0;
    border-radius: var(--radius-md);
    pointer-events: none;
    background: radial-gradient(ellipse at 50% 100%, rgba(245,200,66,0.04) 0%, transparent 60%);
  }

  /* ── Suggestion chips ── */
  .suggestions-block { margin-top: 1rem; }

  .suggestions-header {
    display: block;
    font-family: var(--font-title);
    font-size: 0.62rem;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: rgba(232,213,163,0.35);
    margin-bottom: 0.65rem;
  }

  .suggestion-chips {
    display: flex;
    flex-wrap: wrap;
    gap: 0.45rem;
  }

  .chip {
    background: rgba(255,255,255,0.03);
    border: 1px solid rgba(245,200,66,0.1);
    border-radius: 100px;
    color: rgba(232,213,163,0.5);
    font-size: 0.7rem;
    font-family: var(--font-lore);
    padding: 5px 14px;
    cursor: pointer;
    transition: all 0.18s var(--ease-out);
    text-align: left;
    line-height: 1.3;
  }

  .chip:hover {
    border-color: rgba(245,200,66,0.35);
    color: var(--parchment);
    background: rgba(245,200,66,0.06);
    transform: translateY(-1px);
  }

  .chip-active {
    border-color: rgba(245,200,66,0.55) !important;
    color: var(--gold-bright) !important;
    background: rgba(245,200,66,0.08) !important;
  }

  /* ── Kingdoms arena ── */
  .kingdoms-arena {
    display: grid;
    grid-template-columns: 1fr 64px 1fr;
    gap: 0;
    align-items: start;
  }

  /* Kingdom card */
  .kingdom-card {
    background: rgba(10,10,20,0.6);
    border: 1px solid rgba(255,255,255,0.06);
    border-top: 3px solid var(--k-color, var(--gold-warm));
    border-radius: var(--radius-md);
    padding: 1.4rem 1.25rem 1.25rem;
    position: relative;
    overflow: hidden;
    transition: box-shadow 0.3s;
  }

  .kingdom-card::before {
    content: '';
    position: absolute;
    top: 0; left: 0; right: 0;
    height: 60px;
    background: linear-gradient(180deg, color-mix(in srgb, var(--k-color) 8%, transparent) 0%, transparent 100%);
    pointer-events: none;
  }

  .kingdom-card:hover {
    box-shadow: 0 0 24px color-mix(in srgb, var(--k-color) 20%, transparent);
  }

  .kingdom-badge {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    margin-bottom: 0.25rem;
  }

  .badge-icon { font-size: 1.3rem; }

  .badge-info {
    display: flex;
    flex-direction: column;
    gap: 1px;
  }

  .badge-title {
    font-family: var(--font-title);
    font-size: 0.7rem;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--k-color);
  }

  .badge-sub {
    font-family: var(--font-lore);
    font-size: 0.75rem;
    color: rgba(232,213,163,0.35);
    font-style: italic;
  }

  /* Mini flag */
  .kingdom-flag {
    position: absolute;
    top: 0.75rem;
    right: 0.85rem;
    width: 32px;
    height: 50px;
    opacity: 0.4;
  }

  .ai-side .kingdom-flag {
    right: auto;
    left: 0.85rem;
  }

  /* Input with accent bar */
  .input-wrapper {
    position: relative;
  }

  .input-wrapper input {
    background: rgba(8,8,18,0.8);
    border: 1px solid rgba(255,255,255,0.07);
    border-radius: var(--radius-sm);
    padding: 0.55rem 0.85rem;
    color: var(--parchment);
    font-family: var(--font-body);
    font-size: 0.9rem;
    width: 100%;
    outline: none;
    transition: border-color 0.2s, box-shadow 0.2s;
  }

  .input-wrapper input:focus {
    border-color: rgba(255,255,255,0.15);
    box-shadow: 0 0 0 2px color-mix(in srgb, var(--k-color) 20%, transparent);
  }

  .input-accent {
    position: absolute;
    bottom: 0; left: 0; right: 0;
    height: 2px;
    border-radius: 0 0 var(--radius-sm) var(--radius-sm);
    opacity: 0.5;
    transition: opacity 0.2s;
  }

  .input-wrapper:focus-within .input-accent { opacity: 1; }

  /* Color swatches */
  .color-grid {
    display: flex;
    gap: 7px;
    flex-wrap: wrap;
    margin-top: 0.5rem;
  }

  .color-swatch {
    width: 30px;
    height: 30px;
    border-radius: 50%;
    background: var(--sw);
    border: 2px solid transparent;
    cursor: pointer;
    transition: transform 0.18s var(--ease-spring), border-color 0.15s, box-shadow 0.15s;
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .color-swatch:hover { transform: scale(1.2); }

  .color-swatch.active {
    border-color: white;
    transform: scale(1.1);
    box-shadow: 0 0 8px var(--sw);
  }

  .color-swatch:disabled { opacity: 0.2; cursor: not-allowed; transform: none !important; }

  .swatch-check {
    font-size: 0.6rem;
    color: white;
    font-weight: 700;
    text-shadow: 0 1px 3px rgba(0,0,0,0.6);
    pointer-events: none;
  }

  /* ── VS divider ── */
  .vs-arena {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding-top: 1.5rem;
    gap: 6px;
  }

  .vs-circle {
    width: 48px;
    height: 48px;
    border-radius: 50%;
    background: radial-gradient(circle, rgba(245,200,66,0.12) 0%, rgba(0,0,0,0) 70%);
    border: 2px solid rgba(245,200,66,0.3);
    display: flex;
    align-items: center;
    justify-content: center;
    box-shadow: 0 0 16px rgba(245,200,66,0.1);
    animation: vsPulse 2s ease-in-out infinite;
  }

  .vs-text {
    font-family: var(--font-title);
    font-size: 0.8rem;
    letter-spacing: 0.2em;
    color: var(--gold-dim);
  }

  .vs-lightning {
    width: 2px;
    height: 14px;
    background: linear-gradient(to bottom, rgba(245,200,66,0.4), transparent);
  }

  .vs-lightning.bottom {
    background: linear-gradient(to top, rgba(245,200,66,0.4), transparent);
  }

  @keyframes vsPulse {
    0%,100% { box-shadow: 0 0 16px rgba(245,200,66,0.1); border-color: rgba(245,200,66,0.3); }
    50%      { box-shadow: 0 0 28px rgba(245,200,66,0.2); border-color: rgba(245,200,66,0.5); }
  }

  /* ── Rounds ── */
  .rounds-display {
    display: flex;
    align-items: center;
    gap: 1rem;
    margin-bottom: 1.2rem;
  }

  .rounds-number {
    display: flex;
    align-items: baseline;
    gap: 0.35rem;
  }

  .rounds-value {
    font-family: var(--font-title);
    font-size: 2.2rem;
    line-height: 1;
  }

  .rounds-unit {
    font-family: var(--font-lore);
    font-size: 0.9rem;
    color: rgba(232,213,163,0.4);
    font-style: italic;
  }

  .rounds-tag {
    font-family: var(--font-lore);
    font-size: 0.85rem;
    font-style: italic;
    padding: 3px 12px;
    border-radius: 100px;
  }

  .rounds-tag.short {
    background: rgba(231,76,60,0.1);
    border: 1px solid rgba(231,76,60,0.25);
    color: #e07070;
  }

  .rounds-tag.medium {
    background: rgba(245,200,66,0.08);
    border: 1px solid rgba(245,200,66,0.2);
    color: var(--parchment-dark);
  }

  .rounds-tag.long {
    background: rgba(52,152,219,0.1);
    border: 1px solid rgba(52,152,219,0.25);
    color: #70a8d8;
  }

  /* Slider */
  .slider-track-wrapper {
    display: flex;
    align-items: center;
    gap: 0.75rem;
  }

  .slider-label-end {
    font-family: var(--font-title);
    font-size: 0.65rem;
    color: rgba(232,213,163,0.3);
    min-width: 16px;
    text-align: center;
  }

  .rpg-slider-wrapper { flex: 1; position: relative; }

  .rpg-slider-wrapper input[type="range"] {
    -webkit-appearance: none;
    appearance: none;
    width: 100%;
    height: 6px;
    background: linear-gradient(
      90deg,
      rgba(245,200,66,0.6) var(--progress, 50%),
      rgba(255,255,255,0.06) var(--progress, 50%)
    );
    border-radius: 100px;
    outline: none;
    cursor: pointer;
  }

  .rpg-slider-wrapper input[type="range"]::-webkit-slider-thumb {
    -webkit-appearance: none;
    appearance: none;
    width: 20px;
    height: 20px;
    border-radius: 50%;
    background: radial-gradient(circle, var(--gold-bright) 0%, var(--gold-warm) 60%);
    border: 2px solid rgba(0,0,0,0.4);
    box-shadow: 0 0 10px rgba(245,200,66,0.4);
    cursor: pointer;
    transition: transform 0.15s var(--ease-spring), box-shadow 0.15s;
  }

  .rpg-slider-wrapper input[type="range"]:hover::-webkit-slider-thumb {
    transform: scale(1.2);
    box-shadow: 0 0 18px rgba(245,200,66,0.6);
  }

  /* ── Error banner ── */
  .error-banner {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    background: rgba(231,76,60,0.1);
    border: 1px solid rgba(231,76,60,0.3);
    border-left: 3px solid #e74c3c;
    border-radius: var(--radius-sm);
    padding: 0.75rem 1rem;
    color: #e07070;
    font-size: 0.9rem;
    margin-bottom: 1.5rem;
    font-family: var(--font-lore);
  }

  .error-icon { font-size: 1rem; }

  /* ── CTA ── */
  .cta-wrapper {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.85rem;
    padding-top: 0.5rem;
  }

  .cta-aura {
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    width: 80%;
    height: 60px;
    background: radial-gradient(ellipse, rgba(245,200,66,0.15) 0%, transparent 70%);
    filter: blur(12px);
    pointer-events: none;
    animation: auraBreath 2.5s ease-in-out infinite;
  }

  @keyframes auraBreath {
    0%,100% { opacity: 0.6; transform: translate(-50%,-50%) scaleX(1); }
    50%      { opacity: 1;   transform: translate(-50%,-50%) scaleX(1.08); }
  }

  .btn-war {
    position: relative;
    z-index: 1;
    display: inline-flex;
    align-items: center;
    gap: 0.75rem;
    padding: 1rem 2.5rem;
    background: linear-gradient(135deg, #b8860a 0%, var(--gold-bright) 45%, #d4a017 100%);
    border: none;
    border-radius: var(--radius-md);
    font-family: var(--font-title);
    font-size: 1.1rem;
    font-weight: 700;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: #0a0a0f;
    cursor: pointer;
    transition: all 0.25s var(--ease-out);
    box-shadow:
      0 4px 20px rgba(245,200,66,0.3),
      inset 0 1px 0 rgba(255,255,255,0.25);
    overflow: hidden;
  }

  .btn-war::before {
    content: '';
    position: absolute;
    inset: 0;
    background: linear-gradient(135deg, rgba(255,255,255,0.15) 0%, transparent 60%);
    opacity: 0;
    transition: opacity 0.25s;
  }

  .btn-war:hover { 
    transform: translateY(-2px);
    box-shadow: 0 8px 32px rgba(245,200,66,0.5), inset 0 1px 0 rgba(255,255,255,0.3);
  }

  .btn-war:hover::before { opacity: 1; }
  .btn-war:active { transform: translateY(0) scale(0.98); }

  .btn-war:disabled {
    opacity: 0.7;
    cursor: not-allowed;
    pointer-events: none;
  }

  .btn-war-loading {
    background: linear-gradient(135deg, #7a5a06 0%, #b8960a 100%);
  }

  .war-icon {
    font-size: 1.2rem;
    animation: warIconPulse 1.5s ease-in-out infinite;
  }

  .war-icon:last-child { animation-delay: 0.75s; }

  @keyframes warIconPulse {
    0%,100% { transform: scale(1); }
    50%      { transform: scale(1.2); }
  }

  .war-text {
    letter-spacing: 0.14em;
  }

  .war-spinner {
    width: 18px;
    height: 18px;
    border: 2px solid rgba(0,0,0,0.2);
    border-top-color: rgba(0,0,0,0.6);
    border-radius: 50%;
    animation: spin 0.6s linear infinite;
    flex-shrink: 0;
  }

  @keyframes spin { to { transform: rotate(360deg); } }

  .cta-footnote {
    font-family: var(--font-lore);
    font-size: 0.82rem;
    font-style: italic;
    color: rgba(232,213,163,0.28);
    text-align: center;
  }

  /* ── Bab surat (war letter) ── */
  .letter-page {
    position: relative;
    border: 1px solid rgba(245, 200, 66, 0.22);
    border-radius: 4px;
    padding: 1.75rem 2rem;
    margin-bottom: 2.25rem;
    background: linear-gradient(180deg, rgba(26, 26, 44, 0.9) 0%, rgba(14, 14, 26, 0.95) 100%);
    box-shadow:
      0 0 0 1px rgba(0, 0, 0, 0.6),
      0 18px 48px rgba(0, 0, 0, 0.55),
      inset 0 1px 0 rgba(245, 200, 66, 0.08);
    opacity: 0;
    transform: translateY(26px);
    transition: opacity 0.7s var(--ease-out), transform 0.7s var(--ease-out);
  }

  .letter-page.revealed {
    opacity: 1;
    transform: none;
  }

  .letter-chapter-label {
    font-family: var(--font-title);
    font-size: 0.64rem;
    letter-spacing: 0.22em;
    text-transform: uppercase;
    color: rgba(245, 200, 66, 0.75);
    text-align: center;
    margin-bottom: 1.4rem;
    display: flex;
    align-items: center;
    gap: 0.75rem;
  }

  .letter-chapter-label::before,
  .letter-chapter-label::after {
    content: '';
    flex: 1;
    height: 1px;
    background: linear-gradient(90deg, transparent, rgba(245, 200, 66, 0.35), transparent);
  }

  .letter-seal {
    position: absolute;
    right: 1rem;
    bottom: 1rem;
    width: 46px;
    height: 46px;
    border-radius: 50%;
    background: radial-gradient(circle at 35% 30%, #c98d4e 0%, #8a5a2b 55%, #5a3a17 100%);
    box-shadow:
      inset -2px -2px 6px rgba(0, 0, 0, 0.65),
      0 0 12px rgba(0, 0, 0, 0.55);
    pointer-events: none;
    z-index: 2;
  }

  .letter-seal::after {
    content: '';
    position: absolute;
    inset: 9px;
    border-radius: 50%;
    background: radial-gradient(circle at 40% 35%, #e0b27a, #a97c4e 60%, #6e4a28);
    box-shadow: inset 0 0 4px rgba(0, 0, 0, 0.4);
  }

  .letter-page:nth-of-type(2) { transition-delay: 0.12s; }
  .letter-page:nth-of-type(3) { transition-delay: 0.24s; }
  .letter-page:nth-of-type(4) { transition-delay: 0.36s; }

  @media (prefers-reduced-motion: reduce) {
    .letter-page { opacity: 1; transform: none; transition: none; }
  }

  /* ── Responsive ── */
  @media (max-width: 600px) {
    .scroll-wrapper { padding: 2rem 1.25rem 2.5rem; }
    .kingdoms-arena { grid-template-columns: 1fr; }
    .vs-arena { flex-direction: row; padding: 0.75rem 0; }
    .vs-lightning.top  { transform: rotate(90deg); }
    .vs-lightning.bottom { transform: rotate(90deg); }
    .btn-war { font-size: 0.9rem; padding: 0.85rem 1.75rem; }
  }
</style>
