<script lang="ts">
  let {
    isMyTurn,
    currentRound,
    maxRounds,
    myKingdomName,
    enemyKingdomName,
    isAIThinking = false,
  }: {
    isMyTurn: boolean;
    currentRound: number;
    maxRounds: number;
    myKingdomName: string;
    enemyKingdomName: string;
    isAIThinking?: boolean;
  } = $props();
</script>

<div class="turn-banner {isMyTurn ? 'my-turn' : 'enemy-turn'}">
  <div class="banner-wing left" aria-hidden="true"></div>

  <div class="banner-center">
    <!-- Round Badge -->
    <div class="round-badge">
      <span class="round-title">RONDE</span>
      <div class="round-num-box">
        <span class="num-curr">{currentRound}</span>
        <span class="num-sep">/</span>
        <span class="num-max">{maxRounds}</span>
      </div>
    </div>

    <!-- Turn Status Info -->
    <div class="turn-status-box">
      {#if isAIThinking}
        <div class="status-icon ai-spin">⚙</div>
        <div class="status-texts">
          <span class="status-title text-ai">AI Sedang Menyusun Strategi...</span>
          <span class="status-sub">{enemyKingdomName} membalas argumenmu</span>
        </div>
        <div class="thinking-dots">
          <span></span><span></span><span></span>
        </div>
      {:else if isMyTurn}
        <div class="status-icon my-pulse">⚔</div>
        <div class="status-texts">
          <span class="status-title text-gold">Giliranmu Menyerang!</span>
          <span class="status-sub">{myKingdomName} — Ajukan argumen terbaikmu</span>
        </div>
      {:else}
        <div class="status-icon">🛡</div>
        <div class="status-texts">
          <span class="status-title text-dim">Menunggu Lawan...</span>
          <span class="status-sub">{enemyKingdomName}</span>
        </div>
      {/if}
    </div>
  </div>

  <div class="banner-wing right" aria-hidden="true"></div>

  <!-- Bottom Glowing Edge -->
  <div class="glow-edge {isMyTurn ? 'my-glow' : 'ai-glow'}"></div>
</div>

<style>
  .turn-banner {
    display: flex;
    align-items: center;
    justify-content: center;
    position: relative;
    background: linear-gradient(180deg, rgba(28, 28, 46, 0.95) 0%, rgba(18, 18, 30, 0.95) 100%);
    border: 1px solid rgba(245, 200, 66, 0.3);
    border-radius: var(--radius-lg);
    padding: 0.75rem 1.5rem;
    box-shadow: 0 8px 32px rgba(0, 0, 0, 0.6);
    overflow: hidden;
    transition: all 0.3s var(--ease-out);
  }

  .turn-banner.my-turn {
    border-color: rgba(245, 200, 66, 0.6);
    box-shadow: 0 0 25px rgba(245, 200, 66, 0.15), 0 8px 32px rgba(0, 0, 0, 0.6);
  }

  .turn-banner.enemy-turn {
    border-color: rgba(52, 152, 219, 0.5);
    box-shadow: 0 0 25px rgba(52, 152, 219, 0.15), 0 8px 32px rgba(0, 0, 0, 0.6);
  }

  .banner-center {
    display: flex;
    align-items: center;
    gap: 1.5rem;
    z-index: 2;
  }

  .round-badge {
    display: flex;
    flex-direction: column;
    align-items: center;
    padding-right: 1.5rem;
    border-right: 1px solid rgba(255, 255, 255, 0.1);
  }

  .round-title {
    font-family: var(--font-title);
    font-size: 0.62rem;
    letter-spacing: 0.15em;
    color: rgba(232, 213, 163, 0.45);
  }

  .round-num-box {
    display: flex;
    align-items: baseline;
    gap: 3px;
  }

  .num-curr {
    font-family: var(--font-title);
    font-size: 1.6rem;
    font-weight: 700;
    color: var(--gold-bright);
    line-height: 1;
  }

  .num-sep, .num-max {
    font-family: var(--font-title);
    font-size: 0.95rem;
    color: rgba(232, 213, 163, 0.4);
  }

  .turn-status-box {
    display: flex;
    align-items: center;
    gap: 1rem;
  }

  .status-icon {
    font-size: 1.8rem;
    line-height: 1;
  }

  .my-pulse {
    animation: icon-pulse 1.5s ease-in-out infinite;
  }

  @keyframes icon-pulse {
    0%, 100% { transform: scale(1); filter: drop-shadow(0 0 5px var(--gold-bright)); }
    50% { transform: scale(1.18); filter: drop-shadow(0 0 15px var(--gold-bright)); }
  }

  .ai-spin {
    animation: ai-spin-kf 3s linear infinite;
    color: #3498db;
  }

  @keyframes ai-spin-kf {
    0% { transform: rotate(0deg); }
    100% { transform: rotate(360deg); }
  }

  .status-texts {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .status-title {
    font-family: var(--font-title);
    font-size: 0.95rem;
    font-weight: 700;
    letter-spacing: 0.05em;
    text-transform: uppercase;
  }

  .text-gold { color: var(--gold-bright); }
  .text-ai   { color: #3498db; }
  .text-dim  { color: rgba(232, 213, 163, 0.4); }

  .status-sub {
    font-family: var(--font-lore);
    font-size: 0.85rem;
    color: rgba(232, 213, 163, 0.7);
    font-style: italic;
  }

  .thinking-dots {
    display: flex;
    gap: 5px;
    margin-left: 0.5rem;
  }

  .thinking-dots span {
    width: 6px;
    height: 6px;
    background: #3498db;
    border-radius: 50%;
    animation: dot-bounce 1.2s ease-in-out infinite;
  }

  .thinking-dots span:nth-child(2) { animation-delay: 0.2s; }
  .thinking-dots span:nth-child(3) { animation-delay: 0.4s; }

  @keyframes dot-bounce {
    0%, 60%, 100% { transform: translateY(0); opacity: 0.3; }
    30% { transform: translateY(-6px); opacity: 1; }
  }

  /* Glow edge */
  .glow-edge {
    position: absolute;
    bottom: 0;
    left: 0;
    right: 0;
    height: 3px;
    opacity: 0.8;
  }

  .my-glow {
    background: linear-gradient(90deg, transparent, var(--gold-bright), transparent);
    animation: glow-scan 2.5s ease-in-out infinite;
  }

  .ai-glow {
    background: linear-gradient(90deg, transparent, #3498db, transparent);
    animation: glow-scan 2.5s ease-in-out infinite;
  }

  @keyframes glow-scan {
    0% { transform: translateX(-50%); opacity: 0.4; }
    50% { opacity: 1; }
    100% { transform: translateX(50%); opacity: 0.4; }
  }

  @media (max-width: 600px) {
    .banner-center { flex-direction: column; gap: 0.75rem; text-align: center; }
    .round-badge { border-right: none; border-bottom: 1px solid rgba(255,255,255,0.1); padding-right: 0; padding-bottom: 0.5rem; width: 100%; }
    .turn-status-box { flex-direction: column; gap: 0.5rem; }
  }
</style>
