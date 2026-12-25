<script lang="ts">
  import { untrack } from 'svelte';
  import type { KingdomState, Game, CombatResult } from '../lib/api.js';
  import type { HistoryEntry } from '../lib/gameState.svelte.js';
  import { formatTerritory } from '../lib/format.js';

  let {
    game,
    myKingdom,
    enemyKingdom,
    myPlayerId,
    history,
    latestCombat = null,
  }: {
    game: Game;
    myKingdom: KingdomState;
    enemyKingdom: KingdomState;
    myPlayerId: string;
    history: HistoryEntry[];
    latestCombat?: CombatResult | null;
  } = $props();

  const TERRITORY_SEGMENT_COUNT = 30;

  // Derived territory display
  let myTerritoryPercent = $derived(
    game.player1Id === myPlayerId
      ? myKingdom.territoryPercent
      : enemyKingdom.territoryPercent
  );

  let enemyTerritoryPercent = $derived(100 - myTerritoryPercent);

  // Unit markers on the battlefield
  interface UnitMarker {
    id: number;
    type: string;
    x: number;
    fromLeft: boolean;
    age: number;
  }
  let unitMarkers = $state<UnitMarker[]>([]);
  let nextMarkerId = 0;
  let lastHistoryLength = 0;

  // When a new history entry arrives, trigger unit animation.
  // Read unitMarkers through untrack so writing it here does not re-run the effect.
  $effect(() => {
    const len = history.length;
    if (len === 0 || len === lastHistoryLength) return;
    lastHistoryLength = len;
    const last = history[len - 1];

    const fromLeft = !last.isAI;
    const newMarkers: UnitMarker[] = [];
    const unitType = last.combat.unitTriggered;
    const count = unitType === 'artillery' ? 1 : unitType === 'cavalry' ? 2 : 3;

    for (let i = 0; i < count; i++) {
      newMarkers.push({
        id: nextMarkerId++,
        type: unitType,
        x: fromLeft ? 12 + i * 4 : 88 - i * 4,
        fromLeft,
        age: 0,
      });
    }

    unitMarkers = [...untrack(() => unitMarkers), ...newMarkers];

    // Remove old markers after 4.5s
    setTimeout(() => {
      const ids = new Set(newMarkers.map(m => m.id));
      unitMarkers = unitMarkers.filter(m => !ids.has(m.id));
    }, 4500);
  });

  function getUnitIcon(type: string) {
    return type === 'infantry' ? '⚔' : type === 'cavalry' ? '🐴' : '💣';
  }

  function getUnitName(type: string) {
    return type === 'infantry' ? 'Infanteri' : type === 'cavalry' ? 'Kavaleri' : 'Artileri Berat';
  }

  function getHpColor(hp: number) {
    if (hp >= 60) return 'bar-hp';
    if (hp >= 30) return 'bar-hp mid';
    return 'bar-hp low';
  }

  // Territory segments for visual display
  let segments = $derived(
    Array.from({ length: TERRITORY_SEGMENT_COUNT }, (_, i) => {
      const pos = ((i + 0.5) / TERRITORY_SEGMENT_COUNT) * 100;
      return {
        index: i,
        isPlayer: pos < myTerritoryPercent,
      };
    })
  );
</script>

<div class="battle-arena-container">
  <!-- ── Top Status HUD inside arena ── -->
  <div class="arena-top-hud">
    <!-- Left Kingdom (Player) -->
    <div class="hud-kingdom left" style="--k-color: {game.player1KingdomColor}">
      <div class="k-emblem">👑</div>
      <div class="k-info">
        <div class="k-title-row">
          <span class="k-name">{game.player1Id === myPlayerId ? game.player1KingdomName : game.player2KingdomName}</span>
          <span class="tag-you">TUAN RUMAH</span>
        </div>
        <div class="k-stats">
          <span class="hp-num">{myKingdom.hp} <small>HP</small></span>
          <div class="mini-bar-track">
            <div class="mini-bar-fill {getHpColor(myKingdom.hp)}" style="width: {myKingdom.hp}%"></div>
          </div>
        </div>
      </div>
    </div>

    <!-- Center Clash Dominance Bar -->
    <div class="clash-dominance-bar">
      <div class="dominance-header">
        <span class="dom-val" style="color: {game.player1KingdomColor}">{formatTerritory(myTerritoryPercent)}</span>
        <span class="dom-title">⚔ PENGUASAAN MEDAN PERANG ⚔</span>
        <span class="dom-val" style="color: {game.player2KingdomColor}">{formatTerritory(enemyTerritoryPercent)}</span>
      </div>
      <div class="territory-track">
        {#each segments as seg (seg.index)}
          <div
            class="seg-block {seg.isPlayer ? 'player' : 'enemy'}"
            style="background: {seg.isPlayer ? game.player1KingdomColor : game.player2KingdomColor}"
          ></div>
        {/each}
        <div class="clash-indicator" style="left: {myTerritoryPercent}%">
          <div class="clash-spark"></div>
        </div>
      </div>
    </div>

    <!-- Right Kingdom (AI) -->
    <div class="hud-kingdom right" style="--k-color: {game.player2KingdomColor}">
      <div class="k-info right-align">
        <div class="k-title-row justify-end">
          <span class="tag-ai">MUSUH AI</span>
          <span class="k-name">{game.player1Id === myPlayerId ? game.player2KingdomName : game.player1KingdomName}</span>
        </div>
        <div class="k-stats justify-end">
          <div class="mini-bar-track">
            <div class="mini-bar-fill {getHpColor(enemyKingdom.hp)}" style="width: {enemyKingdom.hp}%; background: {game.player2KingdomColor}"></div>
          </div>
          <span class="hp-num" style="color: {game.player2KingdomColor}">{enemyKingdom.hp} <small>HP</small></span>
        </div>
      </div>
      <div class="k-emblem ai">🤖</div>
    </div>
  </div>

  <!-- ── Majestic Battlefield Widescreen SVG ── -->
  <div class="battlefield-viewport">
    <svg
      class="battlefield-svg"
      viewBox="0 0 1200 380"
      preserveAspectRatio="xMidYMid meet"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Medan perang kerajaaan"
    >
      <defs>
        <!-- Sky Atmosphere -->
        <radialGradient id="sky-glow" cx="50%" cy="100%" r="70%">
          <stop offset="0%" stop-color="#2a0808" stop-opacity="0.4" />
          <stop offset="50%" stop-color="#0f0f24" stop-opacity="0.3" />
          <stop offset="100%" stop-color="#07070d" stop-opacity="1" />
        </radialGradient>

        <linearGradient id="ground-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#181828" />
          <stop offset="25%" stop-color="#12121e" />
          <stop offset="100%" stop-color="#09090f" />
        </linearGradient>

        <!-- Kingdom Territory Beams -->
        <linearGradient id="k1-beam" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="{game.player1KingdomColor}" stop-opacity="0.25" />
          <stop offset="80%" stop-color="{game.player1KingdomColor}" stop-opacity="0.05" />
          <stop offset="100%" stop-color="{game.player1KingdomColor}" stop-opacity="0" />
        </linearGradient>

        <linearGradient id="k2-beam" x1="1" y1="0" x2="0" y2="0">
          <stop offset="0%" stop-color="{game.player2KingdomColor}" stop-opacity="0.25" />
          <stop offset="80%" stop-color="{game.player2KingdomColor}" stop-opacity="0.05" />
          <stop offset="100%" stop-color="{game.player2KingdomColor}" stop-opacity="0" />
        </linearGradient>

        <!-- Clash zone glow -->
        <radialGradient id="clash-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#f5c842" stop-opacity="0.6" />
          <stop offset="50%" stop-color="#f5c842" stop-opacity="0.1" />
          <stop offset="100%" stop-color="#000" stop-opacity="0" />
        </radialGradient>
      </defs>

      <!-- Sky Background -->
      <rect width="1200" height="380" fill="#07070e" />
      <rect width="1200" height="380" fill="url(#sky-glow)" />

      <!-- Distant Mountain Silhouettes -->
      <path d="M0,240 Q150,170 320,210 Q480,160 650,200 Q820,150 1000,190 L1200,220 L1200,380 L0,380 Z" fill="#0c0c16" opacity="0.8" />
      <path d="M0,270 Q200,220 450,250 Q700,210 950,240 L1200,260 L1200,380 L0,380 Z" fill="#10101c" opacity="0.9" />

      <!-- Ground & Battlefield Floor -->
      <rect x="0" y="270" width="1200" height="110" fill="url(#ground-grad)" />
      <line x1="0" y1="270" x2="1200" y2="270" stroke="rgba(255,255,255,0.08)" stroke-width="2" />
      
      <!-- Grid lines on ground for strategy feel -->
      {#each Array(15) as _, i}
        <line x1="{i * 80}" y1="270" x2="{(i - 3) * 100}" y2="380" stroke="rgba(255,255,255,0.02)" stroke-width="1" />
      {/each}
      <line x1="0" y1="310" x2="1200" y2="310" stroke="rgba(255,255,255,0.03)" stroke-width="1" />
      <line x1="0" y1="350" x2="1200" y2="350" stroke="rgba(255,255,255,0.03)" stroke-width="1" />

      <!-- Kingdom Territory Light Overlay -->
      <rect x="0" y="0" width="{myTerritoryPercent * 12}" height="380" fill="url(#k1-beam)" />
      <rect x="{myTerritoryPercent * 12}" y="0" width="{enemyTerritoryPercent * 12}" height="380" fill="url(#k2-beam)" />

      <!-- The Clash Frontline (Moving divider) -->
      <g transform="translate({myTerritoryPercent * 12}, 0)">
        <line x1="0" y1="0" x2="0" y2="380" stroke="#f5c842" stroke-width="2" stroke-dasharray="6,4" opacity="0.7" />
        <circle cx="0" cy="270" r="40" fill="url(#clash-glow)" />
        <polygon points="0,260 -8,270 0,280 8,270" fill="#f5c842" opacity="0.8" />
      </g>

      <!-- ── Left Castle (Player) ── -->
      <g transform="translate(60, 160)">
        <!-- Castle Shadow -->
        <ellipse cx="40" cy="115" rx="60" ry="12" fill="#000" opacity="0.6" />
        <!-- Main Fortress Towers -->
        <rect x="10" y="30" width="60" height="85" fill="#141426" rx="2" />
        <rect x="0" y="10" width="22" height="105" fill="#1a1a30" rx="1" />
        <rect x="58" y="15" width="22" height="100" fill="#1a1a30" rx="1" />
        <rect x="25" y="-10" width="30" height="70" fill="#1e1e38" rx="2" />
        <!-- Battlements -->
        <rect x="-2" y="4" width="8" height="10" fill="#1a1a30" />
        <rect x="14" y="4" width="8" height="10" fill="#1a1a30" />
        <rect x="56" y="8" width="8" height="10" fill="#1a1a30" />
        <rect x="72" y="8" width="8" height="10" fill="#1a1a30" />
        <rect x="25" y="-18" width="8" height="10" fill="#1e1e38" />
        <rect x="47" y="-18" width="8" height="10" fill="#1e1e38" />
        <!-- Gate Arch -->
        <rect x="28" y="75" width="24" height="40" fill="#080810" rx="12" />
        <!-- Windows with Kingdom Color Glow -->
        <rect x="6" y="30" width="8" height="15" fill="{game.player1KingdomColor}" opacity="0.6" rx="4" />
        <rect x="66" y="35" width="8" height="15" fill="{game.player1KingdomColor}" opacity="0.6" rx="4" />
        <rect x="36" y="15" width="8" height="20" fill="{game.player1KingdomColor}" opacity="0.8" rx="4" />
        <!-- Waving Flag -->
        <line x1="40" y1="-18" x2="40" y2="-45" stroke="{game.player1KingdomColor}" stroke-width="2.5" />
        <polygon points="40,-45 65,-35 40,-25" fill="{game.player1KingdomColor}" />
        <circle cx="40" cy="-45" r="3" fill="#f5c842" />
      </g>

      <!-- ── Right Castle (AI) ── -->
      <g transform="translate(1060, 160)">
        <ellipse cx="40" cy="115" rx="60" ry="12" fill="#000" opacity="0.6" />
        <rect x="10" y="30" width="60" height="85" fill="#141426" rx="2" />
        <rect x="0" y="15" width="22" height="100" fill="#1a1a30" rx="1" />
        <rect x="58" y="10" width="22" height="105" fill="#1a1a30" rx="1" />
        <rect x="25" y="-10" width="30" height="70" fill="#1e1e38" rx="2" />
        <rect x="-2" y="8" width="8" height="10" fill="#1a1a30" />
        <rect x="14" y="8" width="8" height="10" fill="#1a1a30" />
        <rect x="56" y="4" width="8" height="10" fill="#1a1a30" />
        <rect x="72" y="4" width="8" height="10" fill="#1a1a30" />
        <rect x="25" y="-18" width="8" height="10" fill="#1e1e38" />
        <rect x="47" y="-18" width="8" height="10" fill="#1e1e38" />
        <rect x="28" y="75" width="24" height="40" fill="#080810" rx="12" />
        <rect x="6" y="35" width="8" height="15" fill="{game.player2KingdomColor}" opacity="0.6" rx="4" />
        <rect x="66" y="30" width="8" height="15" fill="{game.player2KingdomColor}" opacity="0.6" rx="4" />
        <rect x="36" y="15" width="8" height="20" fill="{game.player2KingdomColor}" opacity="0.8" rx="4" />
        <line x1="40" y1="-18" x2="40" y2="-45" stroke="{game.player2KingdomColor}" stroke-width="2.5" />
        <polygon points="40,-45 15,-35 40,-25" fill="{game.player2KingdomColor}" />
        <circle cx="40" cy="-45" r="3" fill="#f5c842" />
      </g>

      <!-- ── Background Army Formations (Silhouettes waiting on ground) ── -->
      {#each Array(12) as _, i}
        <g transform="translate({180 + i * 18}, {285 + (i % 3) * 6})" opacity="0.4">
          <line x1="0" y1="-15" x2="0" y2="0" stroke="{game.player1KingdomColor}" stroke-width="1.5" />
          <circle cx="0" cy="-6" r="3" fill="#1e1e30" />
          <rect x="-3" y="-3" width="6" height="8" fill="#1e1e30" />
        </g>
      {/each}

      {#each Array(12) as _, i}
        <g transform="translate({1020 - i * 18}, {285 + (i % 3) * 6})" opacity="0.4">
          <line x1="0" y1="-15" x2="0" y2="0" stroke="{game.player2KingdomColor}" stroke-width="1.5" />
          <circle cx="0" cy="-6" r="3" fill="#1e1e30" />
          <rect x="-3" y="-3" width="6" height="8" fill="#1e1e30" />
        </g>
      {/each}

      <!-- ── Animated Charging Units (From recent combat) ── -->
      {#each unitMarkers as marker (marker.id)}
        <g class="unit-charge-group {marker.fromLeft ? 'charge-right' : 'charge-left'}">
          <!-- Glowing trail -->
          <ellipse
            cx="0" cy="295" rx="25" ry="6"
            fill="{marker.fromLeft ? game.player1KingdomColor : game.player2KingdomColor}"
            opacity="0.3"
          />
          <!-- Unit Shield / Banner -->
          <circle
            cx="0" cy="285" r="16"
            fill="{marker.fromLeft ? game.player1KingdomColor : game.player2KingdomColor}"
            stroke="#f5c842" stroke-width="2"
          />
          <text x="0" y="291" text-anchor="middle" font-size="14">{getUnitIcon(marker.type)}</text>
          <!-- Floating unit name tag -->
          <rect x="-35" y="250" width="70" height="16" fill="rgba(0,0,0,0.8)" rx="4" stroke="#f5c842" stroke-width="1" />
          <text x="0" y="262" text-anchor="middle" font-size="9" fill="#f5c842" font-family="Cinzel" font-weight="700">
            {getUnitName(marker.type)}
          </text>
        </g>
      {/each}
    </svg>
  </div>
</div>

<style>
  .battle-arena-container {
    width: 100%;
    background: var(--bg-elevated);
    border: 1px solid rgba(245, 200, 66, 0.3);
    border-radius: var(--radius-lg);
    box-shadow: 
      0 0 40px rgba(0, 0, 0, 0.8),
      inset 0 0 60px rgba(0, 0, 0, 0.5),
      0 0 20px rgba(245, 200, 66, 0.08);
    overflow: hidden;
    position: relative;
    display: flex;
    flex-direction: column;
  }

  /* ── HUD Top inside Arena ── */
  .arena-top-hud {
    display: grid;
    grid-template-columns: minmax(200px, 1fr) 2fr minmax(200px, 1fr);
    align-items: center;
    gap: 1rem;
    padding: 0.85rem 1.5rem;
    background: linear-gradient(180deg, rgba(10, 10, 20, 0.95) 0%, rgba(15, 15, 26, 0.8) 100%);
    border-bottom: 1px solid rgba(255, 255, 255, 0.08);
    z-index: 10;
  }

  .hud-kingdom {
    display: flex;
    align-items: center;
    gap: 0.75rem;
  }

  .hud-kingdom.right { justify-content: flex-end; }

  .k-emblem {
    font-size: 1.8rem;
    width: 44px;
    height: 44px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(255, 255, 255, 0.04);
    border: 1px solid var(--k-color);
    border-radius: 50%;
    box-shadow: 0 0 15px color-mix(in srgb, var(--k-color) 30%, transparent);
  }

  .k-info {
    display: flex;
    flex-direction: column;
    gap: 4px;
    flex: 1;
  }

  .k-title-row {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    flex-wrap: wrap;
  }

  .k-name {
    font-family: var(--font-title);
    font-size: 0.95rem;
    font-weight: 700;
    color: var(--parchment);
    letter-spacing: 0.04em;
  }

  .tag-you, .tag-ai {
    font-family: var(--font-title);
    font-size: 0.58rem;
    padding: 1px 6px;
    border-radius: 3px;
    letter-spacing: 0.1em;
  }

  .tag-you {
    background: rgba(245, 200, 66, 0.15);
    border: 1px solid rgba(245, 200, 66, 0.4);
    color: var(--gold-bright);
  }

  .tag-ai {
    background: rgba(52, 152, 219, 0.15);
    border: 1px solid rgba(52, 152, 219, 0.4);
    color: #3498db;
  }

  .k-stats {
    display: flex;
    align-items: center;
    gap: 0.6rem;
  }

  .hp-num {
    font-family: var(--font-title);
    font-size: 0.85rem;
    font-weight: 700;
    color: #2ecc71;
  }

  .mini-bar-track {
    width: 100px;
    height: 6px;
    background: rgba(255, 255, 255, 0.08);
    border-radius: 100px;
    overflow: hidden;
  }

  .mini-bar-fill {
    height: 100%;
    border-radius: 100px;
    transition: width 0.6s var(--ease-out);
  }

  /* ── Dominance Bar ── */
  .clash-dominance-bar {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 0 1rem;
  }

  .dominance-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-family: var(--font-title);
  }

  .dom-title {
    font-size: 0.7rem;
    letter-spacing: 0.15em;
    color: var(--gold-bright);
    text-shadow: 0 0 10px rgba(245, 200, 66, 0.4);
  }

  .dom-val {
    font-size: 0.9rem;
    font-weight: 700;
  }

  .territory-track {
    display: flex;
    height: 10px;
    background: rgba(0, 0, 0, 0.5);
    border: 1px solid rgba(255, 255, 255, 0.15);
    border-radius: 100px;
    overflow: hidden;
    position: relative;
    gap: 1px;
    padding: 1px;
  }

  .seg-block {
    flex: 1;
    height: 100%;
    transition: background 0.5s ease;
    border-radius: 1px;
  }

  .clash-indicator {
    position: absolute;
    top: -4px;
    bottom: -4px;
    width: 4px;
    background: #f5c842;
    box-shadow: 0 0 12px #f5c842, 0 0 20px white;
    transform: translateX(-50%);
    transition: left 0.6s var(--ease-out);
    z-index: 2;
  }

  /* ── Viewport SVG ── */
  .battlefield-viewport {
    width: 100%;
    position: relative;
    background: #07070e;
    min-height: 280px;
    display: flex;
  }

  .battlefield-svg {
    width: 100%;
    height: auto;
    max-height: 420px;
    display: block;
  }

  /* ── Charge Animation ── */
  .unit-charge-group {
    animation-duration: 4s;
    animation-fill-mode: forwards;
    animation-timing-function: cubic-bezier(0.1, 0.7, 0.3, 1);
  }

  .charge-right { animation-name: charge-right-kf; }
  .charge-left  { animation-name: charge-left-kf; }

  @keyframes charge-right-kf {
    0%   { transform: translate(150px, 0); opacity: 0; }
    15%  { opacity: 1; }
    70%  { transform: translate(650px, 0); opacity: 1; }
    85%  { transform: translate(720px, 0); opacity: 0.6; }
    100% { transform: translate(800px, 0); opacity: 0; }
  }

  @keyframes charge-left-kf {
    0%   { transform: translate(1050px, 0); opacity: 0; }
    15%  { opacity: 1; }
    70%  { transform: translate(550px, 0); opacity: 1; }
    85%  { transform: translate(480px, 0); opacity: 0.6; }
    100% { transform: translate(400px, 0); opacity: 0; }
  }

  @media (max-width: 850px) {
    .arena-top-hud {
      grid-template-columns: 1fr;
      gap: 0.75rem;
    }
    .hud-kingdom.right { justify-content: flex-start; }
    .k-info.right-align { align-items: flex-start; }
    .k-title-row.justify-end, .k-stats.justify-end { justify-content: flex-start; }
  }

  @media (max-width: 600px) {
    .battlefield-viewport {
      min-height: 160px;
    }
    .k-name { font-size: 0.9rem; }
    .k-emblem { width: 36px; height: 36px; font-size: 1.1rem; }
    .territory-label { font-size: 0.8rem; }
    .hud-kingdom { gap: 0.5rem; }
  }
</style>
