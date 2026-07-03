import type { Game, KingdomState, JudgeResult, CombatResult } from './api.js';

export type Phase = 'home' | 'create' | 'game' | 'finished' | 'campaign';

export interface HistoryEntry {
  player: string;
  content: string;
  judgeResult: JudgeResult;
  combat: CombatResult;
  isAI: boolean;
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

  get isMyTurn() {
    return this.game?.currentTurn === this.myPlayerId;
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
      const myHp = this.player1Kingdom?.hp ?? 0;
      const enemyHp = this.player2Kingdom?.hp ?? 0;
      if (enemyHp <= 0) {
        this.winner = 'player';
      } else if (myHp <= 0) {
        this.winner = 'ai';
      } else {
        const myTerr = this.player1Kingdom?.territoryPercent ?? 50;
        const aiTerr = this.player2Kingdom?.territoryPercent ?? 50;
        this.winner = myTerr > aiTerr ? 'player' : myTerr < aiTerr ? 'ai' : 'draw';
      }

      if (this.winner === 'player' && this.campaignPreset) {
        if (!this.conqueredKingdoms.includes(this.campaignPreset.aiKingdomName)) {
          this.conqueredKingdoms = [...this.conqueredKingdoms, this.campaignPreset.aiKingdomName];
        }
      }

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
