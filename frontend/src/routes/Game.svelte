<script lang="ts">
  import { api } from '../lib/api.js';
  import type { JudgeResult, CombatResult, ResolveTurnResponse } from '../lib/api.js';
  import { gs } from '../lib/gameState.svelte.js';
  import type { HistoryEntry } from '../lib/gameState.svelte.js';
  import BattleMap from '../components/BattleMap.svelte';
  import ArgumentInput from '../components/ArgumentInput.svelte';
  import TurnIndicator from '../components/TurnIndicator.svelte';
  import ScoreReveal from '../components/ScoreReveal.svelte';

  // The server rolled the player's side when the game was created. Older
  // games without the field default to PRO, matching the pre-spin behaviour.
  const myPosition = $derived<'pro' | 'contra'>(
    gs.game?.player1Position === 'contra' ? 'contra' : 'pro'
  );
  const enemyPosition = $derived<'pro' | 'contra'>(
    myPosition === 'pro' ? 'contra' : 'pro'
  );

  let argument = $state('');
  let loading = $state(false);
  let aiThinking = $state(false);
  let error = $state('');
  // Optimistic entry shown in the chronicle while the judge is still scoring.
  // Works for both the player's submission and the AI's drafted argument.
  let pendingTurn = $state<{ player: string; content: string; isAI: boolean } | null>(null);

  let showScoreReveal = $state(false);
  let revealJudge = $state<JudgeResult | null>(null);
  let revealCombat = $state<CombatResult | null>(null);
  let autoSpeakAI = $state(true);

  // Optional rebuttal: one side-turn interjection against the opponent's
  // latest argument. Available only while the newest chronicle entry is that
  // argument and it has not been rebutted yet.
  let rebuttalText = $state('');
  let rebuttalLoading = $state(false);
  let rebuttalOpen = $state(false);
  let rebuttalError = $state('');
  const lastHistoryEntry = $derived(gs.history[gs.history.length - 1]);
  const canRebut = $derived(
    gs.isMyTurn &&
      !aiThinking &&
      !!lastHistoryEntry?.isAI &&
      lastHistoryEntry.kind !== 'rebuttal'
  );
  const rebuttalWords = $derived(
    rebuttalText.trim() === '' ? 0 : rebuttalText.trim().split(/\s+/).length
  );
  const rebuttalValid = $derived(rebuttalWords >= 10 && rebuttalWords <= 80);

  const SCORE_REVEAL_MS = 3800;
  let revealTimeout: ReturnType<typeof setTimeout> | undefined;
  let revealResolve: (() => void) | null = null;

  // Close the score reveal panel and let the turn loop continue.
  function closeScoreReveal() {
    showScoreReveal = false;
    if (revealTimeout) {
      clearTimeout(revealTimeout);
      revealTimeout = undefined;
    }
    const resolve = revealResolve;
    revealResolve = null;
    resolve?.();
  }

  // Resolves when the score reveal is dismissed by hand or after its full duration.
  function waitForScoreReveal(durationMs: number): Promise<void> {
    return new Promise((resolve) => {
      revealResolve = resolve;
      revealTimeout = setTimeout(closeScoreReveal, durationMs);
    });
  }

  function speakText(text: string) {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'id-ID';
      utterance.rate = 0.9;
      utterance.pitch = 0.85;
      window.speechSynthesis.speak(utterance);
    }
  }

  // Floating ember particles for RPG atmosphere. Kept modest so low-end
  // phones do not animate dozens of blurred layers at once.
  const embers = Array.from({ length: 16 }, (_, i) => ({
    id: i,
    x: Math.random() * 100,
    size: 1.5 + Math.random() * 2.5,
    delay: Math.random() * 10,
    duration: 8 + Math.random() * 12,
    drift: (Math.random() - 0.5) * 60,
    opacity: 0.2 + Math.random() * 0.4,
  }));

  interface AITurnResult {
    argument: string;
    res: ResolveTurnResponse;
  }

  async function submitArgument() {
    if (loading || !gs.game || !gs.player1Kingdom || !gs.player2Kingdom) return;

    const submitted = argument.trim();
    const gameId = gs.game.id;

    loading = true;
    error = '';
    // Optimistic UI: lock the decree in and show it immediately while the AI
    // judge scores it. Restore the draft if the request fails.
    pendingTurn = {
      player: gs.game.player1KingdomName,
      content: submitted,
      isAI: false,
    };
    argument = '';

    let res: ResolveTurnResponse | null = null;

    try {
      res = await api.resolveTurn({
        gameId,
        playerId: gs.myPlayerId,
        argument: submitted,
      });

      // The player may have navigated away while the judge was thinking.
      if (!gs.game || gs.game.id !== gameId) return;

      const entry: HistoryEntry = {
        player: gs.game.player1KingdomName,
        content: submitted,
        judgeResult: res.judgeResult,
        combat: res.combat,
        isAI: false,
      };

      gs.applyTurnResult(
        entry,
        res.newEnemyHp,
        res.newMyTerritory,
        res.newEnemyTerritory,
        res.newRound,
        res.nextTurn,
        res.gameStatus
      );

      revealJudge = res.judgeResult;
      revealCombat = res.combat;
      showScoreReveal = true;
    } catch (e: unknown) {
      error = e instanceof Error ? e.message : 'Gagal mengirim dekret argumen';
      if (!argument) argument = submitted;
    } finally {
      if (pendingTurn && !pendingTurn.isAI) pendingTurn = null;
      loading = false;
    }

    if (!res || res.gameStatus !== 'active' || !gs.game) return;

    // Start the AI turn right away: the enemy writes its argument and gets
    // judged while the score reveal is still on screen.
    aiThinking = true;
    const aiTurnPromise = fetchAITurn();
    aiTurnPromise.catch(() => {}); // errors are handled in finishAITurn

    await waitForScoreReveal(SCORE_REVEAL_MS);
    await finishAITurn(aiTurnPromise);
  }

  async function fetchAITurn(): Promise<AITurnResult> {
    if (!gs.game) throw new Error('Game belum dimulai');

    const gameId = gs.game.id;
    const aiPlayerId = gs.game.player2Id!;

    // Phase 1: the AI writes its argument. Show it in the chronicle right away
    // while the judge (phase 2) scores it, mirroring the player's pending draft.
    const draft = await api.generateAIDraft({ gameId, playerId: aiPlayerId });
    const argument = draft.argument;

    if (gs.game && gs.game.id === gameId) {
      pendingTurn = {
        player: gs.game.player2KingdomName,
        content: argument,
        isAI: true,
      };
    }

    // Phase 2: judge the drafted argument and resolve combat.
    const res = await api.resolveTurn({
      gameId,
      playerId: aiPlayerId,
      argument,
    });

    return { argument, res };
  }

  async function finishAITurn(aiTurnPromise: Promise<AITurnResult>) {
    aiThinking = true;
    error = '';

    try {
      const { argument: aiArgument, res } = await aiTurnPromise;

      if (!gs.game) return;

      const entry: HistoryEntry = {
        player: gs.game.player2KingdomName,
        content: aiArgument,
        judgeResult: res.judgeResult,
        combat: res.combat,
        isAI: true,
      };

      gs.applyTurnResult(
        entry,
        res.newEnemyHp,
        res.newMyTerritory,
        res.newEnemyTerritory,
        res.newRound,
        res.nextTurn,
        res.gameStatus
      );

      if (autoSpeakAI) {
        speakText(aiArgument);
      }
    } catch (e: unknown) {
      error = e instanceof Error ? e.message : 'AI gagal merespons strategi musuh';
    } finally {
      if (pendingTurn?.isAI) pendingTurn = null;
      aiThinking = false;
    }
  }

  // If the AI turn request fails, the game is still waiting for the AI player.
  // Without a retry the player would be stuck on the waiting desk forever.
  function retryAITurn() {
    if (aiThinking) return;
    error = '';
    aiThinking = true;
    finishAITurn(fetchAITurn());
  }

  async function submitRebuttal() {
    if (rebuttalLoading || !rebuttalValid || !gs.game) return;

    const submitted = rebuttalText.trim();
    rebuttalLoading = true;
    rebuttalError = '';

    try {
      const res = await api.rebuttalTurn({
        gameId: gs.game.id,
        playerId: gs.myPlayerId,
        argument: submitted,
      });

      const entry: HistoryEntry = {
        player: gs.game.player1KingdomName,
        content: submitted,
        judgeResult: res.judgeResult,
        combat: res.combat,
        isAI: false,
        kind: 'rebuttal',
      };

      gs.applyRebuttalResult(
        entry,
        res.newMyHp,
        res.newEnemyHp,
        res.newMyTerritory,
        res.newEnemyTerritory,
        res.gameStatus
      );

      rebuttalText = '';
      rebuttalOpen = false;
      revealJudge = res.judgeResult;
      revealCombat = res.combat;
      showScoreReveal = true;
    } catch (e: unknown) {
      rebuttalError = e instanceof Error ? e.message : 'Sanggahan gagal dikirim';
    } finally {
      rebuttalLoading = false;
    }
  }

  function unitLabel(type: string) {
    return type === 'infantry' ? '⚔ Infanteri' : type === 'cavalry' ? '🐴 Kavaleri' : '💣 Artileri';
  }
</script>

{#if gs.game && gs.player1Kingdom && gs.player2Kingdom}
<div class="rpg-game-page">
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

  <!-- ── Top Royal Header Bar ── -->
  <header class="royal-header-bar">
    <div class="header-nav">
      <button class="btn-back-palace" onclick={() => gs.navigateTo('home')} title="Kembali ke Istana Utama">
        <span class="back-ico">←</span>
        <span>Istana</span>
      </button>
    </div>

    <!-- Center Turn Banner HUD -->
    <div class="header-turn-area">
      <TurnIndicator
        isMyTurn={gs.isMyTurn}
        currentRound={gs.game.roundNumber}
        maxRounds={gs.game.maxRounds}
        myKingdomName={gs.game.player1KingdomName}
        enemyKingdomName={gs.game.player2KingdomName}
        isAIThinking={aiThinking}
      />
    </div>

    <div class="header-spacer"></div>
  </header>

  <!-- ── Topic Decree Banner ── -->
  <div class="topic-decree-banner">
    <div class="decree-frame left"></div>
    <div class="decree-content">
      <span class="decree-icon">📜</span>
      <span class="decree-title">DEKRET MEDAN PERANG:</span>
      <span class="decree-text">"{gs.game.topic}"</span>
    </div>
    <div class="decree-side-row">
      <span class="side-pill mine {myPosition}">
        <span class="side-pill-cap">Sisi Kamu</span>
        <strong>{myPosition === 'pro' ? 'PRO' : 'KONTRA'}</strong>
        <span class="side-pill-verb">
          {myPosition === 'pro' ? '· Membela topik' : '· Menentang topik'}
        </span>
      </span>
      <span class="side-pill enemy {enemyPosition}">
        <span class="side-pill-cap">Lawan</span>
        <strong>{enemyPosition === 'pro' ? 'PRO' : 'KONTRA'}</strong>
      </span>
    </div>
    <div class="decree-frame right"></div>
  </div>

  {#if error}
    <div class="royal-alert-error" role="alert">
      <span class="alert-ico">⚠</span>
      <span class="alert-msg">{error}</span>
    </div>
  {/if}

  <!-- ── CENTER STAGE: DOMINATING BATTLE ARENA ── -->
  <section class="arena-stage">
    <BattleMap
      game={gs.game}
      myKingdom={gs.player1Kingdom}
      enemyKingdom={gs.player2Kingdom}
      myPlayerId={gs.myPlayerId}
      history={gs.history}
      latestCombat={revealCombat}
    />
  </section>

  <!-- ── BOTTOM COMMAND CONSOLE & CHRONICLES ── -->
  <section class="bottom-command-grid">
    <!-- Left Column: Command Desk / Argument Writing -->
    <div class="command-column">
      {#if gs.isMyTurn && !aiThinking}
        {#if canRebut}
          <div class="rebuttal-desk">
            <div class="rebuttal-head">
              <span class="rebuttal-ico">🗣</span>
              <div>
                <h3 class="rebuttal-title">Sanggah argumen lawan?</h3>
                <p class="rebuttal-stakes">
                  Opsional — tidak menghabiskan giliranmu. Nilai hakim &gt;9: damage kavaleri 2× ·
                  7–9: damage normal · &lt;7: boomerang, HP-mu −10.
                </p>
              </div>
            </div>
            {#if rebuttalOpen}
              <textarea
                class="rebuttal-textarea"
                rows="3"
                bind:value={rebuttalText}
                placeholder="Bantah langsung poin lawan di atas… (10–80 kata)"
                disabled={rebuttalLoading}
              ></textarea>
              <div class="rebuttal-actions">
                <button
                  type="button"
                  class="btn-rebuttal-submit"
                  onclick={submitRebuttal}
                  disabled={!rebuttalValid || rebuttalLoading}
                >
                  {rebuttalLoading ? 'Hakim menilai…' : `🐴 Serang Balik (${rebuttalWords}/80 kata)`}
                </button>
                <button
                  type="button"
                  class="btn-rebuttal-cancel"
                  onclick={() => { rebuttalOpen = false; rebuttalText = ''; rebuttalError = ''; }}
                  disabled={rebuttalLoading}
                >
                  Lewati
                </button>
              </div>
              {#if rebuttalError}
                <p class="rebuttal-error" role="alert">{rebuttalError}</p>
              {/if}
            {:else}
              <button
                type="button"
                class="btn-rebuttal-open"
                onclick={() => (rebuttalOpen = true)}
              >
                🗣 Sanggah sekarang
              </button>
            {/if}
          </div>
        {/if}
        <ArgumentInput
          bind:argument
          {loading}
          position={myPosition}
          onSubmit={submitArgument}
          artilleryCooldown={gs.player1Kingdom.artilleryCooldown}
        />
      {:else if aiThinking}
        <div class="ai-thinking-desk">
          <div class="thinking-emblem">⚙</div>
          <h3 class="thinking-title">Musuh Sedang Menganalisis Strategi...</h3>
          <p class="thinking-lore">
            <em>{gs.game.player2KingdomName}</em> sedang berkonsultasi dengan penasihat perang dan menyusun balasan atas argumenmu. Persiapkan pertahananmu!
          </p>
          <div class="magic-loader">
            <span class="rune">✦</span>
            <span class="rune">✦</span>
            <span class="rune">✦</span>
          </div>
        </div>
      {:else}
        <div class="waiting-desk">
          <div class="waiting-emblem">🛡</div>
          <h3>Giliran Lawan Beraksi</h3>
          <p class="text-muted">Menunggu pergerakan lawan di medan perang...</p>
          <button type="button" class="btn-retry-ai" onclick={retryAITurn}>
            ↻ Coba Giliran AI Lagi
          </button>
        </div>
      {/if}
    </div>

    <!-- Right Column: War Chronicles / Argument History -->
    <div class="chronicles-column">
      <div class="chronicles-card">
        <div class="chronicles-header">
          <div class="chr-title-wrap">
            <span class="chr-icon">📜</span>
            <h3 class="chr-title">Babad Riwayat Perang</h3>
          </div>
          <div class="chr-actions">
            <button
              type="button"
              class="btn-tts-toggle {autoSpeakAI ? 'active' : ''}"
              onclick={() => autoSpeakAI = !autoSpeakAI}
              title="Toggle otomatis bicara untuk AI"
            >
              🔊 Auto-Suara: {autoSpeakAI ? 'ON' : 'OFF'}
            </button>
            <span class="chr-count">{gs.history.length} Serangan</span>
          </div>
        </div>

        <hr class="gold-divider" style="margin: 0.5rem 0 1rem 0;" />

        <div class="chronicles-list">
          {#if pendingTurn}
            <div
              class="history-scroll {pendingTurn.isAI ? 'ai-scroll' : 'player-scroll'} pending-scroll"
              aria-busy="true"
            >
              <div class="scroll-top">
                <span class="who-badge {pendingTurn.isAI ? 'ai' : 'player'}">
                  {pendingTurn.isAI ? '🤖' : '👑'} {pendingTurn.player}
                </span>
                <span class="pending-badge">⚖️ Menunggu penilaian hakim...</span>
              </div>
              <p class="arg-text">"{pendingTurn.content}"</p>
              <div class="pending-skeleton" aria-hidden="true">
                <span></span>
                <span></span>
                <span></span>
              </div>
            </div>
          {/if}

          {#if gs.history.length === 0 && !pendingTurn}
            <div class="empty-chronicle">
              <span class="empty-icon">🕊</span>
              <p class="empty-text">
                Belum ada panah argumen yang dilepaskan.<br />
                <em>Jadilah yang pertama menabuh genderang perang!</em>
              </p>
            </div>
          {:else}
            {#each [...gs.history].reverse() as entry, i (gs.history.length - 1 - i)}
              <div class="history-scroll {entry.isAI ? 'ai-scroll' : 'player-scroll'}">
                <div class="scroll-top">
                  <span class="who-badge {entry.isAI ? 'ai' : 'player'}">
                    {entry.isAI ? '🤖 ' : '👑 '} {entry.player}
                  </span>
                  <span class="unit-badge {entry.combat.unitTriggered}">
                    {unitLabel(entry.combat.unitTriggered)}
                  </span>
                  {#if entry.kind === 'rebuttal'}
                    <span class="damage-tag">🗣 Sanggahan</span>
                  {/if}
                  {#if entry.combat.selfDamage > 0}
                    <span class="damage-tag">🪃 Boomerang −{entry.combat.selfDamage} HP dirimu</span>
                  {:else}
                    <span class="damage-tag">-{entry.combat.totalDamage} HP</span>
                  {/if}
                  <button
                    type="button"
                    class="btn-speak-arg"
                    onclick={() => speakText(entry.content)}
                    title="Dengarkan orasi suara"
                  >
                    🔊
                  </button>
                </div>

                <p class="arg-text">"{entry.content}"</p>

                <div class="judge-note">
                  <span class="judge-ico">⚖️</span>
                  <span class="judge-txt"><strong>Hakim:</strong> {entry.judgeResult.reasoning}</span>
                </div>

                {#if entry.judgeResult.flagged_fallacy}
                  <div class="fallacy-warn">
                    <span class="warn-ico">⚠ Fallacy:</span>
                    <span>{entry.judgeResult.flagged_fallacy}</span>
                  </div>
                {/if}
              </div>
            {/each}
          {/if}
        </div>
      </div>
    </div>
  </section>
</div>

<ScoreReveal
  judgeResult={revealJudge}
  combat={revealCombat}
  visible={showScoreReveal}
  onClose={closeScoreReveal}
/>
{/if}

<style>
  /* ── Page Shell ── */
  .rpg-game-page {
    min-height: 100vh;
    display: flex;
    flex-direction: column;
    padding: 1rem 1.5rem 3rem 1.5rem;
    position: relative;
    overflow-x: hidden;
    gap: 1.25rem;
  }

  /* ── Atmospheric Layers (same as Home/Create) ── */
  .atmo-layer {
    position: fixed;
    inset: 0;
    pointer-events: none;
    z-index: 0;
  }

  .fog-back {
    background:
      radial-gradient(ellipse 85% 50% at 50% -10%, rgba(139, 26, 26, 0.2) 0%, transparent 65%),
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

  /* ── Header Bar ── */
  .royal-header-bar {
    display: grid;
    grid-template-columns: 1fr auto 1fr;
    align-items: center;
    position: relative;
    z-index: 10;
  }

  .header-nav { display: flex; justify-content: flex-start; }
  .header-spacer { display: flex; justify-content: flex-end; }

  .btn-back-palace {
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
  }

  .btn-back-palace:hover {
    color: var(--gold-bright);
    border-color: rgba(245, 200, 66, 0.5);
    background: rgba(245, 200, 66, 0.08);
    transform: translateX(-3px);
  }

  .back-ico { font-size: 1rem; transition: transform 0.2s; }
  .btn-back-palace:hover .back-ico { transform: translateX(-3px); }

  /* ── Topic Decree Banner ── */
  .topic-decree-banner {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.4rem;
    background: linear-gradient(90deg, rgba(212, 160, 23, 0) 0%, rgba(212, 160, 23, 0.12) 25%, rgba(212, 160, 23, 0.12) 75%, rgba(212, 160, 23, 0) 100%);
    border-top: 1px solid rgba(245, 200, 66, 0.25);
    border-bottom: 1px solid rgba(245, 200, 66, 0.25);
    padding: 0.6rem 1.5rem;
    position: relative;
    z-index: 5;
    text-align: center;
  }

  .decree-side-row {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
    flex-wrap: wrap;
  }

  .side-pill {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    padding: 0.2rem 0.7rem;
    border-radius: 100px;
    border: 1px solid rgba(245, 200, 66, 0.4);
    background: rgba(245, 200, 66, 0.1);
    color: var(--gold-bright);
    font-family: var(--font-title);
    font-size: 0.66rem;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    line-height: 1.4;
  }

  .side-pill strong {
    font-size: 0.8rem;
    letter-spacing: 0.1em;
    font-weight: 700;
  }

  .side-pill.contra {
    border-color: rgba(231, 76, 60, 0.5);
    background: rgba(231, 76, 60, 0.13);
    color: #f2836f;
  }

  .side-pill.mine { box-shadow: 0 0 14px rgba(245, 200, 66, 0.16); }
  .side-pill.mine.contra { box-shadow: 0 0 14px rgba(231, 76, 60, 0.18); }

  .side-pill-cap {
    color: rgba(232, 213, 163, 0.55);
    font-size: 0.6rem;
  }

  .side-pill-verb {
    font-family: var(--font-lore);
    font-style: italic;
    text-transform: none;
    letter-spacing: 0;
    font-size: 0.82rem;
    color: rgba(232, 213, 163, 0.72);
  }

  .side-pill.enemy { opacity: 0.85; }

  .decree-content {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    flex-wrap: wrap;
    justify-content: center;
  }

  .decree-icon { font-size: 1.1rem; }

  .decree-title {
    font-family: var(--font-title);
    font-size: 0.72rem;
    letter-spacing: 0.15em;
    text-transform: uppercase;
    color: var(--gold-bright);
    font-weight: 700;
  }

  .decree-text {
    font-family: var(--font-lore);
    font-size: 1.05rem;
    color: var(--parchment);
    font-style: italic;
  }

  /* ── Error Alert ── */
  .royal-alert-error {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    background: rgba(231, 76, 60, 0.15);
    border: 1px solid rgba(231, 76, 60, 0.4);
    border-left: 4px solid #e74c3c;
    border-radius: var(--radius-sm);
    padding: 0.85rem 1.25rem;
    color: #f08080;
    font-family: var(--font-lore);
    font-size: 0.95rem;
    position: relative;
    z-index: 10;
  }

  /* ── Arena Stage (Dominating Screen) ── */
  .arena-stage {
    width: 100%;
    position: relative;
    z-index: 5;
  }

  /* ── Bottom Command Grid ── */
  .bottom-command-grid {
    display: grid;
    grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
    gap: 1.5rem;
    position: relative;
    z-index: 5;
    align-items: start;
  }

  /* Rebuttal side-turn desk */
  .rebuttal-desk {
    background: linear-gradient(180deg, rgba(46, 24, 24, 0.9) 0%, rgba(26, 18, 24, 0.95) 100%);
    border: 1px dashed rgba(231, 76, 60, 0.45);
    border-radius: var(--radius-lg);
    padding: 1.1rem 1.25rem;
    margin-bottom: 1rem;
    display: flex;
    flex-direction: column;
    gap: 0.7rem;
  }

  .rebuttal-head { display: flex; gap: 0.7rem; align-items: flex-start; }
  .rebuttal-ico { font-size: 1.4rem; }
  .rebuttal-title {
    font-family: var(--font-title);
    font-size: 0.95rem;
    letter-spacing: 0.08em;
    color: #f08080;
  }
  .rebuttal-stakes {
    font-family: var(--font-lore);
    font-size: 0.8rem;
    color: rgba(232, 213, 163, 0.72);
    line-height: 1.5;
    margin-top: 0.2rem;
  }
  .rebuttal-textarea {
    background: rgba(10, 10, 20, 0.75);
    border: 1px solid rgba(245, 200, 66, 0.25);
    border-radius: var(--radius-md);
    padding: 0.6rem 0.75rem;
    color: var(--parchment);
    font-family: var(--font-lore);
    font-size: 0.9rem;
    resize: vertical;
    outline: none;
  }
  .rebuttal-actions { display: flex; gap: 0.5rem; align-items: center; }
  .btn-rebuttal-open, .btn-rebuttal-submit {
    background: rgba(231, 76, 60, 0.16);
    border: 1px solid rgba(231, 76, 60, 0.5);
    border-radius: 999px;
    padding: 0.4rem 1rem;
    color: #f5a08a;
    font-family: var(--font-title);
    font-size: 0.75rem;
    letter-spacing: 0.06em;
    cursor: pointer;
  }
  .btn-rebuttal-submit:disabled, .btn-rebuttal-open:disabled { opacity: 0.45; cursor: not-allowed; }
  .btn-rebuttal-cancel {
    background: none;
    border: none;
    color: var(--parchment-dark);
    font-family: var(--font-title);
    font-size: 0.75rem;
    cursor: pointer;
  }
  .rebuttal-error { color: #f08080; font-size: 0.8rem; }

  /* Command Desk & AI Thinking */
  .command-column {
    display: flex;
    flex-direction: column;
  }

  .ai-thinking-desk, .waiting-desk {
    background: linear-gradient(180deg, rgba(28, 28, 46, 0.9) 0%, rgba(20, 20, 34, 0.95) 100%);
    border: 1px solid rgba(52, 152, 219, 0.3);
    border-radius: var(--radius-lg);
    padding: 2.5rem 2rem;
    text-align: center;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 1rem;
    box-shadow: 0 8px 32px rgba(0, 0, 0, 0.5);
  }

  .waiting-desk {
    border-color: rgba(245, 200, 66, 0.2);
    padding: 2rem;
  }

  .btn-retry-ai {
    margin-top: 0.25rem;
    padding: 0.55rem 1rem;
    border-radius: 999px;
    border: 1px solid rgba(245, 200, 66, 0.4);
    background: rgba(245, 200, 66, 0.1);
    color: var(--gold-bright);
    font-family: var(--font-title);
    font-size: 0.75rem;
    letter-spacing: 0.06em;
    cursor: pointer;
  }

  .btn-retry-ai:hover {
    background: rgba(245, 200, 66, 0.18);
  }

  .thinking-emblem, .waiting-emblem {
    font-size: 2.5rem;
    animation: float-pulse 3s ease-in-out infinite;
  }

  @keyframes float-pulse {
    0%, 100% { transform: translateY(0); }
    50% { transform: translateY(-8px); }
  }

  .thinking-title {
    font-family: var(--font-title);
    font-size: 1.2rem;
    color: #3498db;
    letter-spacing: 0.05em;
  }

  .thinking-lore {
    font-family: var(--font-lore);
    font-size: 1rem;
    color: rgba(232, 213, 163, 0.7);
    max-width: 480px;
    line-height: 1.6;
  }

  .magic-loader {
    display: flex;
    gap: 12px;
    margin-top: 0.5rem;
  }

  .rune {
    font-size: 1.2rem;
    color: #3498db;
    animation: rune-glow 1.5s ease-in-out infinite alternate;
  }

  .rune:nth-child(2) { animation-delay: 0.3s; color: #5dade2; }
  .rune:nth-child(3) { animation-delay: 0.6s; color: #85c1e9; }

  @keyframes rune-glow {
    0% { transform: scale(0.8); opacity: 0.3; }
    100% { transform: scale(1.3); opacity: 1; text-shadow: 0 0 10px #3498db; }
  }

  /* War Chronicles Column */
  .chronicles-column {
    display: flex;
    flex-direction: column;
    height: 100%;
  }

  .chronicles-card {
    background: linear-gradient(180deg, rgba(28, 28, 46, 0.95) 0%, rgba(18, 18, 30, 0.98) 100%);
    border: 1px solid rgba(245, 200, 66, 0.25);
    border-radius: var(--radius-lg);
    padding: 1.25rem 1.5rem;
    box-shadow: 0 8px 32px rgba(0, 0, 0, 0.5);
    display: flex;
    flex-direction: column;
    max-height: 600px;
  }

  .chronicles-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  .chr-title-wrap {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }

  .chr-icon { font-size: 1.2rem; }

  .chr-title {
    font-family: var(--font-title);
    font-size: 0.95rem;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--gold-bright);
  }

  .chr-count {
    font-family: var(--font-title);
    font-size: 0.7rem;
    padding: 2px 8px;
    background: rgba(245, 200, 66, 0.1);
    border: 1px solid rgba(245, 200, 66, 0.2);
    border-radius: 100px;
    color: var(--parchment-dark);
  }

  .chronicles-list {
    display: flex;
    flex-direction: column;
    gap: 0.85rem;
    overflow-y: auto;
    padding-right: 0.5rem;
    flex: 1;
  }

  .empty-chronicle {
    text-align: center;
    padding: 3rem 1rem;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.75rem;
  }

  .empty-icon { font-size: 2.2rem; opacity: 0.5; }

  .empty-text {
    font-family: var(--font-lore);
    font-size: 0.95rem;
    color: rgba(232, 213, 163, 0.45);
    line-height: 1.6;
  }

  .history-scroll {
    background: rgba(10, 10, 20, 0.7);
    border: 1px solid rgba(255, 255, 255, 0.06);
    border-left: 4px solid transparent;
    border-radius: var(--radius-md);
    padding: 0.85rem 1rem;
    animation: fade-in 0.35s var(--ease-out);
    display: flex;
    flex-direction: column;
    gap: 0.45rem;
  }

  .player-scroll {
    border-left-color: var(--gold-warm);
    background: linear-gradient(135deg, rgba(212, 160, 23, 0.06), rgba(10, 10, 20, 0.7));
  }

  .pending-scroll {
    border-style: dashed;
    border-left-style: solid;
    opacity: 0.9;
  }

  .pending-badge {
    font-family: var(--font-title);
    font-size: 0.68rem;
    color: var(--parchment-dark);
    letter-spacing: 0.04em;
  }

  .pending-skeleton {
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
  }

  .pending-skeleton span {
    display: block;
    height: 10px;
    border-radius: 999px;
    background: linear-gradient(90deg, #141422 25%, #1c1c2e 50%, #141422 75%);
    background-size: 200% 100%;
    animation: pending-shimmer 1.2s linear infinite;
  }

  .pending-skeleton span:nth-child(1) { width: 78%; }
  .pending-skeleton span:nth-child(2) { width: 56%; }
  .pending-skeleton span:nth-child(3) { width: 34%; }

  @keyframes pending-shimmer {
    to { background-position: -200% 0; }
  }

  .ai-scroll {
    border-left-color: #3498db;
    background: linear-gradient(135deg, rgba(52, 152, 219, 0.06), rgba(10, 10, 20, 0.7));
  }

  @keyframes fade-in {
    from { opacity: 0; transform: translateY(10px); }
    to { opacity: 1; transform: translateY(0); }
  }

  .scroll-top {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    flex-wrap: wrap;
  }

  .who-badge {
    font-family: var(--font-title);
    font-size: 0.75rem;
    font-weight: 700;
    flex: 1;
  }

  .who-badge.player { color: var(--gold-bright); }
  .who-badge.ai     { color: #3498db; }

  .unit-badge {
    font-size: 0.68rem;
    font-family: var(--font-title);
    padding: 2px 8px;
    border-radius: 4px;
    font-weight: 600;
  }

  .unit-badge.infantry  { background: rgba(46, 204, 113, 0.15); border: 1px solid rgba(46, 204, 113, 0.3); color: #2ecc71; }
  .unit-badge.cavalry   { background: rgba(243, 156, 18, 0.15); border: 1px solid rgba(243, 156, 18, 0.3); color: #f39c12; }
  .unit-badge.artillery { background: rgba(231, 76, 60, 0.15);  border: 1px solid rgba(231, 76, 60, 0.3);  color: #e74c3c; }

  .damage-tag {
    font-family: var(--font-title);
    font-size: 0.8rem;
    font-weight: 700;
    color: var(--red);
  }

  .arg-text {
    font-family: var(--font-lore);
    font-size: 0.95rem;
    color: var(--parchment);
    line-height: 1.5;
    font-style: italic;
  }

  .judge-note {
    font-size: 0.8rem;
    color: rgba(232, 213, 163, 0.65);
    background: rgba(0, 0, 0, 0.3);
    padding: 0.5rem 0.65rem;
    border-radius: 4px;
    border-left: 2px solid rgba(245, 200, 66, 0.3);
    display: flex;
    gap: 6px;
  }

  .judge-ico { flex-shrink: 0; }
  .judge-txt { line-height: 1.4; }

  .fallacy-warn {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 0.75rem;
    background: rgba(231, 76, 60, 0.12);
    border: 1px solid rgba(231, 76, 60, 0.3);
    padding: 4px 8px;
    border-radius: 4px;
    color: #f08080;
  }

  .warn-ico { font-weight: 700; }

  .chr-actions {
    display: flex;
    align-items: center;
    gap: 0.6rem;
  }

  .btn-tts-toggle {
    background: rgba(255, 255, 255, 0.05);
    border: 1px solid rgba(255, 255, 255, 0.15);
    border-radius: 100px;
    padding: 3px 10px;
    font-size: 0.7rem;
    color: rgba(232, 213, 163, 0.6);
    cursor: pointer;
    transition: all 0.2s;
    font-family: var(--font-title);
  }

  .btn-tts-toggle.active {
    background: rgba(52, 152, 219, 0.2);
    border-color: #3498db;
    color: #85c1e9;
  }

  .btn-speak-arg {
    background: none;
    border: none;
    font-size: 0.9rem;
    cursor: pointer;
    opacity: 0.7;
    transition: transform 0.2s, opacity 0.2s;
    padding: 0 4px;
  }

  .btn-speak-arg:hover {
    opacity: 1;
    transform: scale(1.2);
  }

  @media (max-width: 950px) {
    .bottom-command-grid {
      grid-template-columns: 1fr;
      gap: 1.5rem;
    }
    .royal-header-bar {
      grid-template-columns: 1fr;
      gap: 1rem;
      justify-items: center;
    }
    .header-nav { width: 100%; justify-content: flex-start; }
    .chronicles-card { max-height: 450px; }
  }

  @media (max-width: 600px) {
    .game-page { padding: 0.5rem; }
    .arena-stage { padding: 0.75rem 0.5rem; }
    .desk-card, .chronicles-card { padding: 1rem; }
    .topic-decree-banner { padding: 0.5rem 0.75rem; font-size: 0.8rem; flex-direction: column; text-align: center; }
    .decree-text { font-size: 0.85rem; }
    .btn-back-palace { padding: 0.4rem 0.8rem; font-size: 0.7rem; }
  }
</style>
