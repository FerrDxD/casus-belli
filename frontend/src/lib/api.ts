import { getGuestSessionId, getToken } from './authStorage.js';

export const BASE = import.meta.env.VITE_API_URL || 'http://localhost:3001';

// Error carrying the HTTP status so callers can react to 401 (expired token).
export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

// GET requests with the same path and identity share one in-flight promise.
// Mutations (createGame, resolveTurn) are intentionally never deduplicated.
const inFlightGets = new Map<string, Promise<unknown>>();

// Let the auth store react when a stored token is rejected by the backend.
// Kept as a hook so this module never imports the reactive store (no cycle).
let unauthorizedHandler: (() => void) | null = null;

export function setUnauthorizedHandler(handler: (() => void) | null) {
  unauthorizedHandler = handler;
}

const DEFAULT_TIMEOUT_MS = 15_000;
// A turn can include an AI call (backend timeout 60s), so allow extra room.
const TURN_TIMEOUT_MS = 75_000;

function identityHeaders(): Record<string, string> {
  const headers: Record<string, string> = {};
  const token = getToken();
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const guestId = getGuestSessionId();
  if (guestId) headers['X-Guest-Session'] = guestId;
  return headers;
}

async function request<T>(
  path: string,
  options?: RequestInit,
  timeoutMs = DEFAULT_TIMEOUT_MS
): Promise<T> {
  const method = (options?.method ?? 'GET').toUpperCase();
  const identity = identityHeaders();
  // Identity is part of the key so a guest response is never reused after login.
  const cacheKey = `${identity.Authorization ?? ''}|${identity['X-Guest-Session'] ?? ''}|${path}`;

  if (method === 'GET') {
    const pending = inFlightGets.get(cacheKey);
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
          ...identity,
          ...(hasBody ? { 'Content-Type': 'application/json' } : {}),
          ...(options?.headers ?? {}),
        },
        signal: controller.signal,
      });

      const text = await res.text();
      let data: { error?: string; message?: string } | null = null;
      try {
        data = text ? JSON.parse(text) : null;
      } catch {
        // Non-JSON error page (proxy/CDN); fall through to status error.
      }

      if (!res.ok) {
        // Auth endpoints report credential errors themselves; for anything
        // else a 401 means the stored token is stale.
        if (res.status === 401 && !path.startsWith('/api/auth/') && unauthorizedHandler) {
          unauthorizedHandler();
        }
        throw new ApiError(
          data?.error || data?.message || `HTTP ${res.status}`,
          res.status
        );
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
    inFlightGets.set(cacheKey, run);
    run.finally(() => {
      if (inFlightGets.get(cacheKey) === run) inFlightGets.delete(cacheKey);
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
  /** Server-rolled side for player 1; the opponent argues the opposite. */
  player1Position: 'pro' | 'contra';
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
  selfDamage: number;
}

export interface RebuttalCombatResult extends CombatResult {
  outcome: 'jackpot' | 'hit' | 'boomerang';
  finalScore: number;
  damageToEnemy: number;
}

export interface RebuttalResponse {
  judgeResult: JudgeResult;
  combat: RebuttalCombatResult;
  newEnemyHp: number;
  newMyHp: number;
  newMyTerritory: number;
  newEnemyTerritory: number;
  newRound: number;
  nextTurn: string;
  gameStatus: 'active' | 'finished';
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

export interface AuthUser {
  id: string;
  email: string;
  displayName: string;
  kingdomName: string;
  kingdomColor: string;
}

export interface AuthResponse {
  token: string;
  user: AuthUser;
}

export interface AuthStatusResponse {
  authenticated: boolean;
  type: 'user' | 'guest' | 'none';
  userId?: string;
  guestSessionId?: string;
}

export interface LoginPayload {
  email: string;
  password: string;
  upgradeFromGuest?: string;
}

export interface RegisterApiPayload {
  email: string;
  displayName: string;
  password: string;
  kingdomName?: string;
  upgradeFromGuest?: string;
}

export const api = {
  authStatus: () => request<AuthStatusResponse>('/api/auth/status'),

  authMe: () => request<{ user: AuthUser }>('/api/auth/me'),

  login: (payload: LoginPayload) =>
    request<AuthResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  register: (payload: RegisterApiPayload) =>
    request<AuthResponse>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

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

  // Optional side-turn rebuttal of the opponent's latest argument.
  rebuttalTurn: (payload: { gameId: string; playerId: string; argument: string }) =>
    request<RebuttalResponse>(
      '/api/resolve-turn/rebuttal',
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
