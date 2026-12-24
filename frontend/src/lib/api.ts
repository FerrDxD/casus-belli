const BASE = import.meta.env.VITE_API_URL || 'http://localhost:3001';

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data as T;
}

export interface CreateGamePayload {
  topic: string;
  player1KingdomName: string;
  player2KingdomName?: string;
  player1KingdomColor?: string;
  player2KingdomColor?: string;
  mode?: 'pvp' | 'pvai';
  maxRounds?: number;
}

export interface GameResponse {
  game: Game;
  player1Id: string;
  player2Id: string | null;
}

export interface Game {
  id: string;
  topic: string;
  mode: 'pvp' | 'pvai';
  status: 'waiting' | 'active' | 'finished';
  player1Id: string;
  player2Id: string | null;
  player1KingdomName: string;
  player2KingdomName: string;
  player1KingdomColor: string;
  player2KingdomColor: string;
  currentTurn: string;
  roundNumber: number;
  maxRounds: number;
  createdAt: string;
}

export interface KingdomState {
  id: string;
  gameId: string;
  playerId: string;
  hp: number;
  territoryPercent: number;
  artilleryCooldown: number;
  unitsOnField: unknown[];
}

export interface JudgeResult {
  logika: number;
  faktual: number;
  relevansi: number;
  retorika: number;
  explicitly_counters_previous: boolean;
  reasoning: string;
  flagged_fallacy: string | null;
}

export interface CombatResult {
  unitTriggered: 'infantry' | 'cavalry' | 'artillery';
  infantryPower: number;
  cavalryPower: number;
  artilleryPower: number;
  artilleryTriggered: boolean;
  totalDamage: number;
}

export interface ResolveTurnResponse {
  judgeResult: JudgeResult;
  combat: CombatResult;
  newEnemyHp: number;
  newMyTerritory: number;
  newEnemyTerritory: number;
  newRound: number;
  nextTurn: string;
  gameStatus: 'active' | 'finished';
}

export const api = {
  createGame: (payload: CreateGamePayload) =>
    request<GameResponse>('/api/games', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getGame: (id: string) =>
    request<{ game: Game; kingdoms: KingdomState[] }>(`/api/games/${id}`),

  judge: (payload: { topic: string; position: 'pro' | 'contra'; argument: string; history?: Array<{ player: string; content: string }> }) =>
    request<JudgeResult>('/api/judge', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getOpponentArgument: (payload: { topic: string; opponentArgument: string; history?: Array<{ player: string; content: string }> }) =>
    request<{ argument: string }>('/api/opponent', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  resolveTurn: (payload: { gameId: string; playerId: string; argument: string }) =>
    request<ResolveTurnResponse>('/api/resolve-turn', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  resolveAITurn: (payload: { gameId: string; playerId: string }) =>
    request<ResolveTurnResponse & { argument: string }>('/api/resolve-turn/ai', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
