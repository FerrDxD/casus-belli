<script lang="ts">
  import type { JudgeResult, CombatResult } from '../lib/api.js';

  let {
    judgeResult,
    combat,
    visible = false,
    onClose,
  }: {
    judgeResult: JudgeResult | null;
    combat: CombatResult | null;
    visible: boolean;
    onClose: () => void;
  } = $props();

  const AXIS_CONFIG = [
    { key: 'logika', label: 'Validitas Logis', icon: '🧠', color: '#9b59b6' },
    { key: 'faktual', label: 'Dukungan Faktual', icon: '📚', color: '#3498db' },
    { key: 'relevansi', label: 'Relevansi', icon: '🎯', color: '#2ecc71' },
    { key: 'retorika', label: 'Daya Retorika', icon: '🔥', color: '#e67e22' },
  ] as const;

  function getScore(key: (typeof AXIS_CONFIG)[number]['key']): number {
    return judgeResult?.[key] ?? 0;
  }

  function unitLabel(type: string | undefined) {
    switch (type) {
      case 'infantry': return '⚔ Infanteri';
      case 'cavalry': return '🐴 Kavaleri';
      case 'artillery': return '💣 Artileri';
      default: return '';
    }
  }

  // Animated reveal: each bar reveals with delay
  let revealed = $state(false);
  $effect(() => {
    if (visible) {
      // Small delay so transition plays after modal appears
      setTimeout(() => { revealed = true; }, 100);
    } else {
      revealed = false;
    }
  });
</script>

{#if visible && judgeResult && combat}
  <!-- Backdrop -->
  <button class="backdrop" onclick={onClose} aria-label="Tutup painelnya"></button>

  <div class="score-panel" role="dialog" aria-label="Hasil penilaian argumen">
    <div class="panel-top">
      <h3>📋 Penilaian Hakim</h3>
      <button class="close-btn" onclick={onClose} aria-label="Tutup">✕</button>
    </div>

    <!-- 4-axis scores -->
    <div class="axes">
      {#each AXIS_CONFIG as ax, i}
        {@const score = getScore(ax.key)}
        <div class="axis-row" style="animation-delay: {i * 80}ms">
          <div class="axis-header">
            <span class="axis-icon">{ax.icon}</span>
            <span class="axis-label">{ax.label}</span>
            <span class="axis-score" style="color: {ax.color}">{score.toFixed(1)}</span>
          </div>
          <div class="bar-track">
            <div
              class="bar-fill"
              style="
                width: {revealed ? score * 10 : 0}%;
                background: {ax.color};
                transition: width 0.8s cubic-bezier(0.16, 1, 0.3, 1) {i * 100}ms;
              "
            ></div>
          </div>
        </div>
      {/each}
    </div>

    <hr class="gold-divider" />

    <!-- Combat result -->
    <div class="combat-result">
      <div class="unit-triggered">
        <span class="unit-label">Unit Dipanggil</span>
        <span class="unit-badge {combat.unitTriggered}">{unitLabel(combat.unitTriggered)}</span>
      </div>
      <div class="damage-display">
        <span class="damage-label">Damage</span>
        <span class="damage-value">-{combat.totalDamage} HP</span>
      </div>
    </div>

    {#if combat.selfDamage > 0}
      <div class="fallacy-tag">
        🪃 Boomerang! Sanggahanmu meleset — HP-mu sendiri −{combat.selfDamage} dan lawan tidak terluka.
      </div>
    {/if}

    {#if judgeResult.explicitly_counters_previous}
      <div class="bonus-tag">
        ⚡ Rebuttal Bonus! Argumenmu secara eksplisit membantah lawan (+50% Kavaleri)
      </div>
    {/if}

    {#if judgeResult.flagged_fallacy}
      <div class="fallacy-tag">
        ⚠ Fallacy Terdeteksi: <strong>{judgeResult.flagged_fallacy}</strong>
      </div>
    {/if}

    <!-- Judge reasoning -->
    <div class="reasoning">
      <p class="reasoning-label">💬 Catatan Hakim</p>
      <p class="reasoning-text">{judgeResult.reasoning}</p>
    </div>
  </div>
{/if}

<style>
  .backdrop {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.6);
    backdrop-filter: blur(4px);
    z-index: 100;
    cursor: default;
    border: none;
    padding: 0;
    width: 100%;
    height: 100%;
  }

  .score-panel {
    position: fixed;
    right: 1rem;
    top: 50%;
    transform: translateY(-50%);
    width: min(380px, calc(100vw - 2rem));
    background: var(--bg-elevated);
    border: var(--border-gold);
    border-radius: var(--radius-lg);
    padding: 1.5rem;
    z-index: 101;
    animation: slide-in 0.35s var(--ease-out);
    max-height: 90vh;
    overflow-y: auto;
  }

  @keyframes slide-in {
    from { opacity: 0; transform: translateY(-50%) translateX(30px); }
    to { opacity: 1; transform: translateY(-50%) translateX(0); }
  }

  .panel-top {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 1.25rem;
  }

  .panel-top h3 {
    font-family: var(--font-title);
    font-size: 1rem;
    color: var(--gold-bright);
    letter-spacing: 0.06em;
  }

  .close-btn {
    background: none;
    border: none;
    color: rgba(232, 213, 163, 0.4);
    cursor: pointer;
    font-size: 1rem;
    padding: 4px;
    transition: color 0.15s;
    line-height: 1;
  }

  .close-btn:hover { color: var(--parchment); }

  .axes {
    display: flex;
    flex-direction: column;
    gap: 1rem;
    margin-bottom: 1rem;
  }

  .axis-row {
    animation: fade-up 0.4s var(--ease-out) both;
  }

  @keyframes fade-up {
    from { opacity: 0; transform: translateY(8px); }
    to { opacity: 1; transform: translateY(0); }
  }

  .axis-header {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    margin-bottom: 5px;
  }

  .axis-icon { font-size: 0.9rem; }

  .axis-label {
    flex: 1;
    font-size: 0.78rem;
    letter-spacing: 0.04em;
    color: rgba(232, 213, 163, 0.7);
  }

  .axis-score {
    font-family: var(--font-title);
    font-size: 0.9rem;
    font-weight: 700;
  }

  .combat-result {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 0.75rem;
  }

  .unit-triggered {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .unit-label, .damage-label {
    font-size: 0.68rem;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: rgba(232, 213, 163, 0.4);
  }

  .damage-display {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 4px;
  }

  .damage-value {
    font-family: var(--font-title);
    font-size: 1.4rem;
    font-weight: 700;
    color: var(--red);
    letter-spacing: 0.02em;
  }

  .bonus-tag {
    background: rgba(243, 156, 18, 0.12);
    border: 1px solid rgba(243, 156, 18, 0.3);
    border-radius: var(--radius-sm);
    padding: 0.5rem 0.75rem;
    font-size: 0.78rem;
    color: #f39c12;
    margin-bottom: 0.5rem;
  }

  .fallacy-tag {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 0.5rem 0.75rem;
    border-radius: var(--radius-sm);
    background: rgba(231, 76, 60, 0.12);
    border: 1px solid rgba(231, 76, 60, 0.3);
    color: #e07070;
    font-size: 0.78rem;
    margin-bottom: 0.75rem;
  }

  .reasoning {
    background: var(--bg-glass);
    border: var(--border-subtle);
    border-radius: var(--radius-sm);
    padding: 0.75rem;
  }

  .reasoning-label {
    font-size: 0.72rem;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: rgba(232, 213, 163, 0.4);
    margin-bottom: 0.4rem;
  }

  .reasoning-text {
    font-family: var(--font-lore);
    font-size: 0.95rem;
    color: rgba(232, 213, 163, 0.8);
    line-height: 1.6;
    font-style: italic;
  }
</style>
