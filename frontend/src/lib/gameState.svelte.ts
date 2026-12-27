import type { Game, KingdomState, JudgeResult, CombatResult } from './api.js';
import {
  claimGuestCampaignProgress,
  loadCampaignProgress,
  saveCampaignProgress,
  type ProgressOwner,
} from './campaignStorage.js';

export type Phase = 'home' | 'create' | 'game' | 'finished' | 'campaign';

export interface HistoryEntry {
  player: string;
  content: string;
  judgeResult: JudgeResult;
  combat: CombatResult;
  isAI: boolean;
  /** 'rebuttal' entries are optional side-turn interjections, not main turns. */
  kind?: 'argument' | 'rebuttal';
}

export interface CampaignPreset {
  topic: string;
  aiKingdomName: string;
  aiColor: string;
  title: string;
  desc: string;
}

// ── Svelte 5: class-based shared state ───────────────────────────
class GameStore {
  phase = $state<Phase>('home');
  game = $state<Game | null>(null);
  player1Kingdom = $state<KingdomState | null>(null);
  player2Kingdom = $state<KingdomState | null>(null);
  myPlayerId = $state<string>('');
  history = $state<HistoryEntry[]>([]);
  winner = $state<'player' | 'ai' | 'draw' | null>(null);
  campaignPreset = $state<CampaignPreset | null>(null);
  conqueredKingdoms = $state<string[]>([]);
  progressOwner = $state<ProgressOwner | null>(null);

  get isMyTurn() {
    return this.game?.currentTurn === this.myPlayerId;
  }

  // Bind campaign progress to the active identity. Switching guest → account
  // claims the progress made as a guest; switching to guest loads the guest
  // bucket (empty after a claim), while the account bucket stays intact.
  setProgressOwner(owner: ProgressOwner | null) {
    if (!owner) {
      this.progressOwner = null;
      return;
    }
    if (this.progressOwner === owner) return;

    const previous = this.progressOwner;
    this.progressOwner = owner;

    if (owner !== 'guest' && previous === 'guest') {
      // Flush in-memory guest progress first so it is included in the claim.
      saveCampaignProgress('guest', this.conqueredKingdoms);
      this.conqueredKingdoms = claimGuestCampaignProgress(owner.slice('user:'.length));
    } else {
      this.conqueredKingdoms = loadCampaignProgress(owner);
    }
  }

  persistProgress() {
    if (!this.progressOwner) return;
    saveCampaignProgress(this.progressOwner, this.conqueredKingdoms);
  }

  navigateTo(p: Phase) {
    this.phase = p;
  }

  startCampaignBattle(preset: CampaignPreset) {
    this.campaignPreset = preset;
    this.phase = 'create';
  }

  initGame(g: Game, kingdoms: KingdomState[], myId: string) {
    this.game = { ...g };
    this.myPlayerId = myId;
    this.history = [];
    this.winner = null;

    const myK = kingdoms.find(k => k.playerId === myId) ?? kingdoms[0];
    const enemyK = kingdoms.find(k => k.playerId !== myId) ?? kingdoms[1];
    this.player1Kingdom = myK;
    this.player2Kingdom = enemyK;
    this.phase = 'game';
  }

  applyTurnResult(
    entry: HistoryEntry,
    nextHpEnemy: number,
    nextMyTerritory: number,
    nextEnemyTerritory: number,
    nextRound: number,
    nextTurn: string,
    gameStatus: 'active' | 'finished'
  ) {
    this.history = [...this.history, entry];

    if (this.game) {
      this.game = { ...this.game, currentTurn: nextTurn, roundNumber: nextRound, status: gameStatus };
    }

    if (entry.isAI) {
      if (this.player1Kingdom) {
        this.player1Kingdom = { ...this.player1Kingdom, hp: nextHpEnemy, territoryPercent: nextEnemyTerritory };
      }
      if (this.player2Kingdom) {
        this.player2Kingdom = { ...this.player2Kingdom, territoryPercent: nextMyTerritory };
      }
    } else {
      if (this.player2Kingdom) {
        this.player2Kingdom = { ...this.player2Kingdom, hp: nextHpEnemy, territoryPercent: nextEnemyTerritory };
      }
      if (this.player1Kingdom) {
        this.player1Kingdom = { ...this.player1Kingdom, territoryPercent: nextMyTerritory };
      }
    }

    if (gameStatus === 'finished') {
      // After the final round (or an early KO) the side with more remaining HP
      // wins. Equal HP after both sides finished the last round is a draw.
      const myHp = this.player1Kingdom?.hp ?? 0;
      const enemyHp = this.player2Kingdom?.hp ?? 0;
      this.winner = myHp > enemyHp ? 'player' : enemyHp > myHp ? 'ai' : 'draw';

      if (this.winner === 'player' && this.campaignPreset) {
        if (!this.conqueredKingdoms.includes(this.campaignPreset.aiKingdomName)) {
          this.conqueredKingdoms = [...this.conqueredKingdoms, this.campaignPreset.aiKingdomName];
          this.persistProgress();
        }
      }

      this.phase = 'finished';
    }
  }

  // A rebuttal never consumes the main turn or advances the round. It may
  // damage the enemy (hit/jackpot) or boomerang onto the player's own HP —
  // which can end the game as a defeat.
  applyRebuttalResult(
    entry: HistoryEntry,
    nextMyHp: number,
    nextEnemyHp: number,
    nextMyTerritory: number,
    nextEnemyTerritory: number,
    gameStatus: 'active' | 'finished'
  ) {
    this.history = [...this.history, entry];

    if (this.game) {
      this.game = { ...this.game, status: gameStatus };
    }
    if (this.player1Kingdom) {
      this.player1Kingdom = {
        ...this.player1Kingdom,
        hp: nextMyHp,
        territoryPercent: nextMyTerritory,
      };
    }
    if (this.player2Kingdom) {
      this.player2Kingdom = {
        ...this.player2Kingdom,
        hp: nextEnemyHp,
        territoryPercent: nextEnemyTerritory,
      };
    }

    if (gameStatus === 'finished') {
      const myHp = this.player1Kingdom?.hp ?? 0;
      const enemyHp = this.player2Kingdom?.hp ?? 0;
      this.winner = myHp > enemyHp ? 'player' : enemyHp > myHp ? 'ai' : 'draw';
      this.phase = 'finished';
    }
  }

  reset() {
    this.game = null;
    this.player1Kingdom = null;
    this.player2Kingdom = null;
    this.myPlayerId = '';
    this.history = [];
    this.winner = null;
    this.campaignPreset = null;
    this.phase = 'home';
  }
}

export const gs = new GameStore();
