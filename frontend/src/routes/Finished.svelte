<script lang="ts">
  import { gs } from '../lib/gameState.svelte.js';
  import { auth } from '../lib/auth.svelte.js';
  import { formatTerritory } from '../lib/format.js';

  let copied = $state(false);

  function copyTreaty() {
    if (!gs.game) return;
    const text = `=== SURAT PERJANJIAN TAKLUK & PENGAKUAN SUPREMASI LOGIKA ===\n\nKami, penguasa dan dewan hakim dari ${gs.game.player2KingdomName}, dengan ini menyatakan menyerah tanpa syarat di hadapan ketajaman logika, validitas fakta, dan retorika dari ${gs.game.player1KingdomName} dalam medan perang perdebatan:\n"${gs.game.topic}"\n\nSetelah ${gs.game.roundNumber} ronde pertempuran sengit, kami mengakui supremasi logika ${gs.game.player1KingdomName} sebagai hukum tertinggi!\n\n#CasusBelli #ArgumentWarfare #DebateGame`;
    navigator.clipboard.writeText(text);
    copied = true;
    setTimeout(() => copied = false, 3500);
  }

  function printTreaty() {
    window.print();
  }
</script>

<div class="finished-page">
  <div class="result-card">
    <div class="result-icon">
      {#if gs.winner === 'player'}
        <span class="trophy">🏆</span>
      {:else if gs.winner === 'ai'}
        <span class="skull">💀</span>
      {:else}
        <span class="balance">⚖</span>
      {/if}
    </div>

    <h1 class="result-title">
      {#if gs.winner === 'player'}
        <span class="shimmer-text">Kemenangan!</span>
      {:else if gs.winner === 'ai'}
        Kekalahan
      {:else}
        Seri
      {/if}
    </h1>

    <p class="result-subtitle">
      {#if gs.winner === 'player'}
        Argumenmu menghancurkan kerajaan lawan. Debater sejati!
      {:else if gs.winner === 'ai'}
        AI berhasil mempertahankan posisinya. Coba lagi!
      {:else}
        Kekuatan yang seimbang. Pertarungan sengit!
      {/if}
    </p>

    <hr class="gold-divider" />

    {#if gs.player1Kingdom && gs.player2Kingdom && gs.game}
      <div class="stats-grid">
        <div class="stat">
          <div class="stat-value" style="color: {gs.game.player1KingdomColor}">
            {gs.player1Kingdom.hp}
          </div>
          <div class="stat-label">HP {gs.game.player1KingdomName}</div>
        </div>
        <div class="stat">
          <div class="stat-value" style="color: {gs.game.player2KingdomColor}">
            {gs.player2Kingdom.hp}
          </div>
          <div class="stat-label">HP {gs.game.player2KingdomName}</div>
        </div>
        <div class="stat">
          <div class="stat-value text-gold">{gs.history.length}</div>
          <div class="stat-label">Total Argumen</div>
        </div>
        <div class="stat">
          <div class="stat-value" style="color: var(--green)">
            {formatTerritory(gs.player1Kingdom.territoryPercent)}
          </div>
          <div class="stat-label">Wilayah Akhirmu</div>
        </div>
      </div>
    {/if}

    {#if gs.history.length > 0}
      {@const best = [...gs.history]
        .filter(h => !h.isAI)
        .sort((a, b) => b.combat.totalDamage - a.combat.totalDamage)[0]}
      {#if best}
        <div class="best-arg">
          <div class="best-arg-label">⭐ Argumenmu Terkuat</div>
          <p class="best-arg-text">{best.content}</p>
          <div class="best-arg-meta">
            Damage: <strong class="text-gold">-{best.combat.totalDamage} HP</strong>
            &nbsp;·&nbsp;
            Unit: <span class="unit-badge {best.combat.unitTriggered}">{best.combat.unitTriggered}</span>
          </div>
        </div>
      {/if}
    {/if}

    {#if gs.winner === 'player' && gs.game}
      <div class="treaty-box">
        <div class="treaty-seal">📜 CAP ROYAL TAKLUK</div>
        <h3 class="treaty-title">SURAT PERJANJIAN MENYERAH</h3>
        <p class="treaty-lore">
          Kami, penguasa dan dewan hakim dari <strong>{gs.game.player2KingdomName}</strong>, dengan ini menyatakan menyerah tanpa syarat di hadapan ketajaman logika dan kekuatan retorika <strong>{gs.game.player1KingdomName}</strong> atas sengketa:<br />
          <em>"{gs.game.topic}"</em>
        </p>
        <div class="treaty-actions">
          <button type="button" class="btn-treaty" onclick={copyTreaty}>
            {copied ? '✓ Teks Tersalin!' : '📄 Salin Perjanjian'}
          </button>
          <button type="button" class="btn-treaty print" onclick={printTreaty}>
            🖨️ Cetak / Unduh PDF
          </button>
        </div>
      </div>
    {/if}

    <!-- Save gate: shown after a win to guests, never blocking further play. -->
    {#if gs.winner === 'player' && !auth.isAuthenticated}
      <div class="save-gate">
        <span class="save-gate-title">Kemenangan ini belum tersimpan permanen</span>
        <span class="save-gate-sub">
          Kamu bermain sebagai tamu. Masuk atau daftar agar progres kampanye dan identitas kerajaanmu tersimpan.
        </span>
        <button
          type="button"
          class="btn-save-gate"
          onclick={() => auth.openAuth('login', 'save')}
        >
          Masuk / Daftar untuk Menyimpan
        </button>
      </div>
    {/if}

    <div class="actions">
      <button
        id="btn-play-again"
        class="btn btn-primary btn-lg"
        onclick={() => gs.reset()}
      >
        ⚔ Main Lagi
      </button>
      <button
        class="btn btn-secondary btn-lg"
        onclick={() => gs.reset()}
      >
        🏠 Menu Utama
      </button>
    </div>
  </div>
</div>

<style>
  .finished-page {
    min-height: 100vh;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 2rem;
  }

  .result-card {
    max-width: 560px;
    width: 100%;
    background: var(--bg-elevated);
    border: var(--border-gold);
    border-radius: var(--radius-xl);
    padding: 3rem 2.5rem;
    text-align: center;
    box-shadow: var(--shadow-gold), var(--shadow-deep);
  }

  .result-icon {
    font-size: 5rem;
    line-height: 1;
    margin-bottom: 1rem;
    animation: pop-in 0.6s var(--ease-spring);
  }

  @keyframes pop-in {
    from { transform: scale(0); opacity: 0; }
    to { transform: scale(1); opacity: 1; }
  }

  .trophy { filter: drop-shadow(0 0 20px gold); }
  .skull { filter: drop-shadow(0 0 10px #e74c3c); }

  .result-title {
    font-size: clamp(2rem, 6vw, 3.5rem);
    font-family: var(--font-title);
    margin-bottom: 0.5rem;
    letter-spacing: 0.08em;
  }

  .result-subtitle {
    font-family: var(--font-lore);
    font-size: 1.1rem;
    color: rgba(232, 213, 163, 0.6);
    margin-bottom: 0;
    font-style: italic;
  }

  .stats-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 1rem;
    margin: 1.5rem 0;
  }

  .stat {
    background: var(--bg-glass);
    border: var(--border-subtle);
    border-radius: var(--radius-md);
    padding: 1rem;
  }

  .stat-value {
    font-family: var(--font-title);
    font-size: 2rem;
    font-weight: 700;
    line-height: 1;
    margin-bottom: 0.3rem;
  }

  .stat-label {
    font-size: 0.72rem;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: rgba(232, 213, 163, 0.4);
  }

  .best-arg {
    background: var(--bg-glass);
    border: var(--border-gold);
    border-radius: var(--radius-md);
    padding: 1.25rem;
    text-align: left;
    margin-bottom: 1.5rem;
  }

  .best-arg-label {
    font-family: var(--font-title);
    font-size: 0.7rem;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--gold-bright);
    margin-bottom: 0.5rem;
  }

  .best-arg-text {
    font-family: var(--font-lore);
    font-style: italic;
    font-size: 0.9rem;
    color: var(--parchment);
    line-height: 1.6;
    margin-bottom: 0.5rem;
  }

  .best-arg-meta {
    font-size: 0.75rem;
    color: rgba(232, 213, 163, 0.5);
    display: flex;
    align-items: center;
    gap: 0.25rem;
    flex-wrap: wrap;
  }

  .actions {
    display: flex;
    gap: 0.75rem;
    justify-content: center;
    flex-wrap: wrap;
  }

  /* ── Treaty of Surrender Parchment Box ── */
  .treaty-box {
    background: linear-gradient(135deg, #dfc896 0%, #ecdba8 50%, #d5ba82 100%);
    border: 2px solid #8c6d36;
    border-radius: var(--radius-lg);
    padding: 1.75rem;
    margin-bottom: 2rem;
    color: #2b1f0c;
    text-align: center;
    box-shadow: 0 10px 30px rgba(0, 0, 0, 0.7), inset 0 0 20px rgba(140, 109, 54, 0.3);
    position: relative;
    animation: unroll-treaty 0.7s var(--ease-out);
  }

  @keyframes unroll-treaty {
    from { transform: scaleY(0.2) translateY(30px); opacity: 0; }
    to { transform: scaleY(1) translateY(0); opacity: 1; }
  }

  .treaty-seal {
    display: inline-block;
    font-family: var(--font-title);
    font-size: 0.75rem;
    font-weight: 700;
    color: #8c1d1d;
    background: rgba(140, 29, 29, 0.15);
    border: 1px dashed #8c1d1d;
    padding: 3px 12px;
    border-radius: 100px;
    margin-bottom: 0.5rem;
    letter-spacing: 0.1em;
  }

  .treaty-title {
    font-family: var(--font-title);
    font-size: 1.15rem;
    color: #4a3311;
    letter-spacing: 0.08em;
    margin-bottom: 0.75rem;
  }

  .treaty-lore {
    font-family: var(--font-lore);
    font-size: 0.95rem;
    line-height: 1.6;
    margin-bottom: 1.25rem;
    color: #3b2a10;
  }

  .treaty-actions {
    display: flex;
    gap: 0.75rem;
    justify-content: center;
    flex-wrap: wrap;
  }

  .btn-treaty {
    background: #4a3311;
    color: #f7eed7;
    border: 1px solid #2b1f0c;
    border-radius: var(--radius-sm);
    padding: 6px 14px;
    font-family: var(--font-title);
    font-size: 0.75rem;
    cursor: pointer;
    transition: all 0.2s;
  }

  .btn-treaty:hover {
    background: #2b1f0c;
    transform: translateY(-2px);
  }

  .btn-treaty.print {
    background: #8c1d1d;
    border-color: #5a1212;
  }

  .btn-treaty.print:hover {
    background: #6a1515;
  }

  .save-gate {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.4rem;
    margin-bottom: 1.5rem;
    padding: 0.9rem 1rem;
    border-radius: 14px;
    background: rgba(245, 200, 66, 0.06);
    border: 1px solid rgba(245, 200, 66, 0.22);
  }

  .save-gate-title {
    font-family: var(--font-title);
    font-size: 0.76rem;
    font-weight: 700;
    letter-spacing: 0.08em;
    color: var(--gold-bright);
  }

  .save-gate-sub {
    max-width: 400px;
    font-size: 0.8rem;
    line-height: 1.55;
    color: rgba(232, 213, 163, 0.65);
  }

  .btn-save-gate {
    margin-top: 0.35rem;
    padding: 0.55rem 1.05rem;
    border-radius: 100px;
    border: 1px solid rgba(245, 200, 66, 0.55);
    background: linear-gradient(135deg, #d4a017, #f5c842);
    color: #1a0e00;
    font-family: var(--font-title);
    font-size: 0.68rem;
    font-weight: 700;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    cursor: pointer;
    transition: transform 0.2s var(--ease-out), box-shadow 0.2s;
  }

  .btn-save-gate:hover {
    transform: translateY(-1px);
    box-shadow: 0 0 20px rgba(245, 200, 66, 0.35);
  }

  .btn-save-gate:focus-visible {
    outline: 2px solid var(--gold-bright);
    outline-offset: 2px;
  }

  @media print {
    :global(body) { background: #fff !important; color: #000 !important; }
    .actions, .save-gate, .best-arg, .stats-grid, .result-icon, .result-subtitle { display: none !important; }
    .treaty-box { box-shadow: none !important; border: 2px solid #000 !important; width: 100% !important; }
    .treaty-actions { display: none !important; }
  }
</style>
