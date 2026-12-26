export const BASE = import.meta.env.VITE_API_URL || 'http://localhost:3001';

// GET requests with the same path share one in-flight promise. Mutations
// (createGame, resolveTurn) are intentionally never deduplicated.
const inFlightGets = new Map<string, Promise<unknown>>();

const DEFAULT_TIMEOUT_MS = 15_000;
// A turn can include an AI call (backend timeout 60s), so allow extra room.
const TURN_TIMEOUT_MS = 75_000;

async function request<T>(
  path: string,
  options?: RequestInit,
  timeoutMs = DEFAULT_TIMEOUT_MS
): Promise<T> {
  const method = (options?.method ?? 'GET').toUpperCase();

  if (method === 'GET') {
    const pending = inFlightGets.get(path);
    if (pending) return pending as Promise<T>;
  }

  const run = (async () => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    const hasBody = options?.body !== undefined;

    try {
      const res = await fetch(`${BASE}${path}`, {
        ...options,
        // Only declare a JSON body when there is one. A Content-Type on GET
        // triggers an unnecessary CORS preflight on cross-origin deployments.
        headers: {
          ...(hasBody ? { 'Content-Type': 'application/json' } : {}),
          ...(options?.headers ?? {}),
        },
        signal: controller.signal,
      });

      const text = await res.text();
      let data: { error?: string } | null = null;
      try {
        data = text ? JSON.parse(text) : null;
      } catch {
        // Non-JSON error page (proxy/CDN); fall through to status error.
      }

      if (!res.ok) {
        throw new Error(data?.error || `HTTP ${res.status}`);
      }
      return data as T;
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw new Error('Permintaan terlalu lama. Coba lagi.');
      }
      throw err;
    } finally {
      clearTimeout(timeout);
    }
  })();

  if (method === 'GET') {
    inFlightGets.set(path, run);
    run.finally(() => {
      if (inFlightGets.get(path) === run) inFlightGets.delete(path);
    }).catch(() => {});
  }

  return run;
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
  /** Returned by the backend so the client can skip a follow-up GET. */
  kingdoms?: KingdomState[];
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

  // No argument = AI turn: the backend writes and judges it in one call.
  resolveTurn: (payload: { gameId: string; playerId: string; argument?: string }) =>
    request<ResolveTurnResponse & { argument?: string }>(
      '/api/resolve-turn',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      TURN_TIMEOUT_MS
    ),

  // Phase 1 of the AI turn: only write the AI's argument so the chronicle can
  // show it while the judge (resolveTurn with that argument) scores it.
  generateAIDraft: (payload: { gameId: string; playerId: string }) =>
    request<{ argument: string }>(
      '/api/resolve-turn/ai-draft',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      TURN_TIMEOUT_MS
    ),
};
