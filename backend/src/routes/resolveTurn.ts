import { Hono } from "hono";
import { db } from "../db/client.js";
import { games, kingdomState, argumentsTable } from "../db/schema.js";
import { eq, and } from "drizzle-orm";
import {
  judgeArgument,
  judgeAIOpponentArgument,
  generateOpponentArgumentWithRetry,
  resolveOpponentTurnWithRetry,
  EmptyAIResponseError,
  type JudgeResult,
} from "../services/ai.js";
import {
  calculateCombat,
  calculateRebuttalCombat,
  shiftTerritory,
  type CombatResult,
  type RebuttalCombatResult,
  type UnitType,
} from "../services/combat.js";

const resolveTurnRouter = new Hono();

type GameRow = typeof games.$inferSelect;
export type KingdomRow = typeof kingdomState.$inferSelect;

// Only the columns the turn resolver actually reads. Keeps the hot path from
// transferring cosmetic fields (colors, createdAt) on every request.
export type TurnGameRow = Pick<
  GameRow,
  | "id"
  | "topic"
  | "mode"
  | "status"
  | "player1Position"
  | "player1Id"
  | "player2Id"
  | "player1KingdomName"
  | "player2KingdomName"
  | "currentTurn"
  | "roundNumber"
  | "maxRounds"
>;

/**
 * Which side a player argues for, given the game's stored player-1 side.
 * Player 2 (including the AI opponent) always argues the opposite side.
 */
export function positionForPlayer(
  game: Pick<TurnGameRow, "player1Id" | "player1Position">,
  playerId: string
): "pro" | "contra" {
  const player1Position: "pro" | "contra" =
    game.player1Position === "contra" ? "contra" : "pro";
  if (playerId === game.player1Id) return player1Position;
  return player1Position === "pro" ? "contra" : "pro";
}

export interface TurnContext {
  game: TurnGameRow;
  myKingdom: KingdomRow;
  enemyKingdom: KingdomRow;
  enemyPlayerId: string;
  history: Array<{ player: string; content: string }>;
  position: "pro" | "contra";
  /** Full argument rows (ids + kinds) for rebuttal targeting. Route-loaded only. */
  argumentRows?: Array<{
    id: string;
    playerId: string;
    content: string;
    turnKind: string;
    rebuttalOfId: string | null;
  }>;
}

type ContextResult =
  | { ok: true; ctx: TurnContext }
  | { ok: false; status: 400 | 403 | 404 | 500; error: string };

async function loadTurnContext(
  gameId: string,
  playerId: string
): Promise<ContextResult> {
  // 1. Load game, kingdoms, and history in parallel. The three queries are
  // independent, so one round-trip to Neon replaces a 3-query waterfall.
  const [[game], kingdoms, argHistory] = await Promise.all([
    db
      .select({
        id: games.id,
        topic: games.topic,
        mode: games.mode,
        status: games.status,
        player1Position: games.player1Position,
        player1Id: games.player1Id,
        player2Id: games.player2Id,
        player1KingdomName: games.player1KingdomName,
        player2KingdomName: games.player2KingdomName,
        currentTurn: games.currentTurn,
        roundNumber: games.roundNumber,
        maxRounds: games.maxRounds,
      })
      .from(games)
      .where(eq(games.id, gameId)),
    db
      .select()
      .from(kingdomState)
      .where(eq(kingdomState.gameId, gameId)),
    db
      .select({
        id: argumentsTable.id,
        playerId: argumentsTable.playerId,
        content: argumentsTable.content,
        turnKind: argumentsTable.turnKind,
        rebuttalOfId: argumentsTable.rebuttalOfId,
      })
      .from(argumentsTable)
      .where(eq(argumentsTable.gameId, gameId))
      .orderBy(argumentsTable.createdAt),
  ]);

  if (!game) {
    return { ok: false, status: 404, error: "Game not found" };
  }
  if (game.status !== "active") {
    return { ok: false, status: 400, error: "Game is not active" };
  }
  if (game.currentTurn !== playerId) {
    return { ok: false, status: 403, error: "Not your turn" };
  }

  // 2. Resolve both kingdoms
  const myKingdom = kingdoms.find((k: KingdomRow) => k.playerId === playerId);
  const enemyPlayerId =
    game.player1Id === playerId ? game.player2Id! : game.player1Id;
  const enemyKingdom = kingdoms.find(
    (k: KingdomRow) => k.playerId === enemyPlayerId
  );

  if (!myKingdom || !enemyKingdom) {
    return { ok: false, status: 500, error: "Kingdom state not found" };
  }

  // 3. Shape argument history for the judge prompt
  const history = argHistory.map(
    (a: { playerId: string; content: string }) => ({
      player:
        a.playerId === game.player1Id
          ? game.player1KingdomName
          : game.player2KingdomName,
      content: a.content,
    })
  );

  // 4. Determine the speaker's debate side from the stored assignment. The
  // opponent always argues the opposite side. Unknown/legacy values fall back
  // to 'pro' for player 1, matching games created before the spin existed.
  const position = positionForPlayer(game, playerId);

  return {
    ok: true,
    ctx: {
      game,
      myKingdom,
      enemyKingdom,
      enemyPlayerId,
      history,
      position,
      argumentRows: argHistory,
    },
  };
}

export interface ArgumentRecord {
  gameId: string;
  playerId: string;
  roundNumber: number;
  content: string;
  scoreLogika: number;
  scoreFactual: number;
  scoreRelevansi: number;
  scoreRetorika: number;
  explicitlyCountersPrevious: boolean;
  reasoning: string;
  flaggedFallacy: string | null;
  unitTriggered: UnitType;
  damageDealt: number;
  turnKind: string;
  rebuttalOfId: string | null;
  selfDamage: number;
}

export interface FinalizeTurnResult {
  // The client needs both to render the score reveal and the chronicle entry.
  judgeResult: JudgeResult;
  combat: CombatResult;
  newEnemyHp: number;
  newMyTerritory: number;
  newEnemyTerritory: number;
  newRound: number;
  newArtilleryCooldown: number;
  nextTurn: string;
  gameStatus: "active" | "finished";
  argumentRecord: ArgumentRecord;
}

/**
 * Pure computation: resolve combat + territory + next state from a turn
 * context. Does not touch the DB, so it can be tested with a fake context.
 * The route handler calls this, then persists the returned values.
 */
export function resolveTurnResult(opts: {
  ctx: TurnContext;
  playerId: string;
  argument: string;
  judgeResult: JudgeResult;
}): FinalizeTurnResult {
  const { ctx, playerId, argument, judgeResult } = opts;
  const { game, myKingdom, enemyKingdom, enemyPlayerId } = ctx;

  const combat = calculateCombat(
    judgeResult,
    myKingdom.artilleryCooldown,
    game.maxRounds
  );

  const newEnemyHp = Math.max(0, enemyKingdom.hp - combat.totalDamage);
  const { newMyTerritory, newEnemyTerritory } = shiftTerritory(
    myKingdom.territoryPercent,
    enemyKingdom.territoryPercent,
    combat.totalDamage
  );

  const newArtilleryCooldown = combat.artilleryTriggered
    ? 3
    : Math.max(0, myKingdom.artilleryCooldown - 1);

  const isPlayer1 = playerId === game.player1Id;
  const nextTurn = isPlayer1 ? game.player2Id! : game.player1Id;
  const finishedRound = !isPlayer1 && game.roundNumber >= game.maxRounds;

  let newStatus: "active" | "finished" = "active";
  if (newEnemyHp <= 0 || finishedRound) {
    newStatus = "finished";
  }

  // Round only advances once player2 has answered and the game continues.
  // On the final turn keep roundNumber at maxRounds so the end screen reports
  // the configured campaign length instead of maxRounds + 1.
  const newRound =
    !isPlayer1 && newStatus === "active"
      ? game.roundNumber + 1
      : game.roundNumber;

  const argumentRecord: ArgumentRecord = {
    gameId: game.id,
    playerId,
    roundNumber: game.roundNumber,
    content: argument,
    scoreLogika: judgeResult.logika,
    scoreFactual: judgeResult.faktual,
    scoreRelevansi: judgeResult.relevansi,
    scoreRetorika: judgeResult.retorika,
    explicitlyCountersPrevious: judgeResult.explicitly_counters_previous,
    reasoning: judgeResult.reasoning ?? "",
    flaggedFallacy: judgeResult.flagged_fallacy,
    unitTriggered: combat.unitTriggered,
    damageDealt: combat.totalDamage,
    turnKind: "argument",
    rebuttalOfId: null,
    selfDamage: combat.selfDamage,
  };

  return {
    judgeResult,
    combat,
    newEnemyHp,
    newMyTerritory,
    newEnemyTerritory,
    newRound,
    newArtilleryCooldown,
    nextTurn,
    gameStatus: newStatus,
    argumentRecord,
  };
}

export interface RebuttalTurnResult {
  judgeResult: JudgeResult;
  combat: RebuttalCombatResult;
  newEnemyHp: number;
  newMyHp: number;
  newMyTerritory: number;
  newEnemyTerritory: number;
  newRound: number;
  nextTurn: string;
  gameStatus: "active" | "finished";
  argumentRecord: ArgumentRecord;
}

/**
 * A rebuttal may target only the opponent's latest main argument, exactly
 * once. Returns an error message, or null when the target is legal.
 */
export function validateRebuttalTarget(
  rows: TurnContext["argumentRows"],
  enemyPlayerId: string,
  targetArgumentId: string
): string | null {
  if (!rows) return "Rebuttal target unavailable";
  const target = rows.find((r) => r.id === targetArgumentId);
  if (!target) return "Rebuttal target not found";
  if (target.playerId !== enemyPlayerId) {
    return "Rebuttal must target an opponent argument";
  }
  if (target.turnKind === "rebuttal") return "Cannot rebut a rebuttal";
  const latestOpponentArgument = [...rows]
    .reverse()
    .find(
      (r) => r.playerId === enemyPlayerId && r.turnKind !== "rebuttal"
    );
  if (latestOpponentArgument?.id !== targetArgumentId) {
    return "Rebuttal must target the opponent's latest argument";
  }
  const alreadyRebutted = rows.some(
    (r) => r.turnKind === "rebuttal" && r.rebuttalOfId === targetArgumentId
  );
  if (alreadyRebutted) return "This argument was already rebutted";
  return null;
}

/**
 * Pure rebuttal resolution: cavalry damage (jackpot/hit) or boomerang
 * self-damage. Never advances the round or consumes the main turn — the
 * rebutting player keeps the turn afterwards. A boomerang can end the game.
 */
export function resolveRebuttalResult(opts: {
  ctx: TurnContext;
  playerId: string;
  argument: string;
  judgeResult: JudgeResult;
  targetArgumentId: string;
}): RebuttalTurnResult {
  const { ctx, playerId, argument, judgeResult, targetArgumentId } = opts;
  const { game, myKingdom, enemyKingdom } = ctx;

  const combat = calculateRebuttalCombat(judgeResult, game.maxRounds);

  const newEnemyHp = Math.max(0, enemyKingdom.hp - combat.damageToEnemy);
  const newMyHp = Math.max(0, myKingdom.hp - combat.selfDamage);

  const territory =
    combat.selfDamage > 0
      ? // Boomerang: territory swings to the enemy by the self-damage amount.
        (() => {
          const swung = shiftTerritory(
            enemyKingdom.territoryPercent,
            myKingdom.territoryPercent,
            combat.selfDamage
          );
          return {
            newMyTerritory: swung.newEnemyTerritory,
            newEnemyTerritory: swung.newMyTerritory,
          };
        })()
      : shiftTerritory(
          myKingdom.territoryPercent,
          enemyKingdom.territoryPercent,
          combat.damageToEnemy
        );

  const gameStatus: "active" | "finished" =
    newEnemyHp <= 0 || newMyHp <= 0 ? "finished" : "active";

  return {
    judgeResult,
    combat,
    newEnemyHp,
    newMyHp,
    newMyTerritory: territory.newMyTerritory,
    newEnemyTerritory: territory.newEnemyTerritory,
    newRound: game.roundNumber,
    nextTurn: playerId,
    gameStatus,
    argumentRecord: {
      gameId: game.id,
      playerId,
      roundNumber: game.roundNumber,
      content: argument,
      scoreLogika: judgeResult.logika,
      scoreFactual: judgeResult.faktual,
      scoreRelevansi: judgeResult.relevansi,
      scoreRetorika: judgeResult.retorika,
      explicitlyCountersPrevious: judgeResult.explicitly_counters_previous,
      reasoning: judgeResult.reasoning ?? "",
      flaggedFallacy: judgeResult.flagged_fallacy,
      unitTriggered: combat.unitTriggered,
      damageDealt: combat.damageToEnemy,
      turnKind: "rebuttal",
      rebuttalOfId: targetArgumentId,
      selfDamage: combat.selfDamage,
    },
  };
}

/**
 * DB-aware wrapper used by the route handler: compute the result, then persist
 * it. Kept separate from `resolveTurnResult` so the pure function stays easy
 * to test without a database.
 */
export async function finalizeTurn(opts: {
  ctx: TurnContext;
  playerId: string;
  argument: string;
  judgeResult: JudgeResult;
}): Promise<FinalizeTurnResult> {
  const result = resolveTurnResult(opts);
  const { game, enemyPlayerId } = opts.ctx;

  await Promise.all([
    db.insert(argumentsTable).values(result.argumentRecord),
    db
      .update(kingdomState)
      .set({
        artilleryCooldown: result.newArtilleryCooldown,
        territoryPercent: result.newMyTerritory,
      })
      .where(
        and(
          eq(kingdomState.gameId, game.id),
          eq(kingdomState.playerId, opts.playerId)
        )
      ),
    db
      .update(kingdomState)
      .set({
        hp: result.newEnemyHp,
        territoryPercent: result.newEnemyTerritory,
      })
      .where(
        and(
          eq(kingdomState.gameId, game.id),
          eq(kingdomState.playerId, enemyPlayerId)
        )
      ),
    db
      .update(games)
      .set({
        currentTurn: result.nextTurn,
        roundNumber: result.newRound,
        status: result.gameStatus,
      })
      .where(eq(games.id, game.id)),
  ]);

  return result;
}

export async function finalizeRebuttal(opts: {
  ctx: TurnContext;
  playerId: string;
  argument: string;
  judgeResult: JudgeResult;
  targetArgumentId: string;
}): Promise<RebuttalTurnResult> {
  const result = resolveRebuttalResult(opts);
  const { game, enemyPlayerId } = opts.ctx;

  await Promise.all([
    db.insert(argumentsTable).values(result.argumentRecord),
    db
      .update(kingdomState)
      .set({
        hp: result.newMyHp,
        territoryPercent: result.newMyTerritory,
      })
      .where(
        and(
          eq(kingdomState.gameId, game.id),
          eq(kingdomState.playerId, opts.playerId)
        )
      ),
    db
      .update(kingdomState)
      .set({
        hp: result.newEnemyHp,
        territoryPercent: result.newEnemyTerritory,
      })
      .where(
        and(
          eq(kingdomState.gameId, game.id),
          eq(kingdomState.playerId, enemyPlayerId)
        )
      ),
    // A rebuttal never consumes the main turn: only the status may change.
    db
      .update(games)
      .set({ status: result.gameStatus })
      .where(eq(games.id, game.id)),
  ]);

  return result;
}

// POST /api/resolve-turn/ai-draft — phase 1 of the AI turn.
// The AI writes its argument and returns it immediately so the client can show
// it in the chronicle while the judge scores it (phase 2, POST /api/resolve-turn
// with the drafted `argument`). Nothing is persisted here.
resolveTurnRouter.post("/ai-draft", async (c) => {
  try {
    const body = await c.req.json<{ gameId: string; playerId: string }>();

    if (!body.gameId || !body.playerId) {
      return c.json({ error: "gameId and playerId are required" }, 400);
    }

    const loaded = await loadTurnContext(body.gameId, body.playerId);
    if (!loaded.ok) {
      return c.json({ error: loaded.error }, loaded.status);
    }
    const { ctx } = loaded;

    if (ctx.game.mode !== "pvai" || body.playerId === ctx.game.player1Id) {
      return c.json({ error: "Only the AI player can draft an argument" }, 400);
    }

    const lastPlayerArg = ctx.history[ctx.history.length - 1];
    const argument = await generateOpponentArgumentWithRetry({
      topic: ctx.game.topic,
      position: ctx.position,
      opponentArgument: lastPlayerArg?.content || "",
      history: ctx.history,
    });

    return c.json({ argument });
  } catch (err) {
    if (err instanceof EmptyAIResponseError) {
      console.error("AI draft error:", err.message);
      return c.json(
        { error: "AI tidak memberi jawaban. Coba kirim giliran lagi." },
        503
      );
    }
    const msg = err instanceof Error ? err.message : String(err);
    console.error("AI draft error:", msg);
    return c.json({ error: `Failed to draft AI argument: ${msg}` }, 500);
  }
});

// POST /api/resolve-turn — resolve a turn.
// With `argument`: judge the submitted argument.
// Without `argument`: the AI player writes and judges its turn in one call.
resolveTurnRouter.post("/", async (c) => {
  try {
    const body = await c.req.json<{
      gameId: string;
      playerId: string;
      argument?: string;
    }>();

    if (!body.gameId || !body.playerId) {
      return c.json({ error: "gameId and playerId are required" }, 400);
    }

    const loaded = await loadTurnContext(body.gameId, body.playerId);
    if (!loaded.ok) {
      return c.json({ error: loaded.error }, loaded.status);
    }
    const { ctx } = loaded;

    const isAITurn = body.argument === undefined;
    const isAIPlayer =
      ctx.game.mode === "pvai" && body.playerId === ctx.game.player2Id;

    if (!isAITurn) {
      const submitted = body.argument!.trim();
      if (!submitted) {
        return c.json({ error: "Argument cannot be empty" }, 400);
      }
      // The AI's draft (phase 2) is not bound by the human minimum length.
      if (!isAIPlayer) {
        const wordCount = submitted.split(/\s+/).length;
        if (wordCount < 20) {
          return c.json({ error: `Argument too short: ${wordCount} words (minimum 20)` }, 400);
        }
      }
    }

    let argument: string;
    let judgeResult: JudgeResult;

    if (isAITurn) {
      if (!isAIPlayer) {
        return c.json({ error: "Only the AI player can skip the argument" }, 400);
      }
      const lastPlayerArg = ctx.history[ctx.history.length - 1];
      const turn = await resolveOpponentTurnWithRetry({
        topic: ctx.game.topic,
        position: ctx.position,
        opponentArgument: lastPlayerArg?.content || "",
        history: ctx.history,
      });
      argument = turn.argument;
      judgeResult = turn.judgeResult;
    } else {
      argument = body.argument!.trim();
      const judgeInput = {
        topic: ctx.game.topic,
        position: ctx.position,
        argument,
        history: ctx.history,
      };
      judgeResult = isAIPlayer
        ? await judgeAIOpponentArgument(judgeInput)
        : await judgeArgument(judgeInput);
    }

    const result = await finalizeTurn({
      ctx,
      playerId: body.playerId,
      argument,
      judgeResult,
    });

    return c.json(isAITurn || isAIPlayer ? { ...result, argument } : result);
  } catch (err) {
    if (err instanceof EmptyAIResponseError) {
      console.error("Resolve turn error:", err.message);
      return c.json(
        { error: "AI tidak memberi jawaban. Coba kirim giliran lagi." },
        503
      );
    }
    const msg = err instanceof Error ? err.message : String(err);
    console.error("Resolve turn error:", msg);
    return c.json({ error: `Failed to resolve turn: ${msg}` }, 500);
  }
});

// POST /api/resolve-turn/rebuttal — optional side-turn interjection.
// Player-only for now (the AI rebuts through its main turn). Judged as
// cavalry: a strong rebuttal hits the enemy, a weak one boomerangs.
resolveTurnRouter.post("/rebuttal", async (c) => {
  try {
    const body = await c.req.json<{
      gameId: string;
      playerId: string;
      argument?: string;
      targetArgumentId?: string;
    }>();

    if (!body.gameId || !body.playerId || !body.targetArgumentId) {
      return c.json(
        { error: "gameId, playerId and targetArgumentId are required" },
        400
      );
    }

    const loaded = await loadTurnContext(body.gameId, body.playerId);
    if (!loaded.ok) {
      return c.json({ error: loaded.error }, loaded.status);
    }
    const { ctx } = loaded;

    if (ctx.game.mode !== "pvai" || body.playerId !== ctx.game.player1Id) {
      return c.json(
        { error: "Rebuttals are available to the human player only" },
        400
      );
    }

    const submitted = body.argument?.trim() ?? "";
    if (!submitted) {
      return c.json({ error: "Argument cannot be empty" }, 400);
    }
    const wordCount = submitted.split(/\s+/).length;
    if (wordCount < 10 || wordCount > 80) {
      return c.json(
        {
          error: `Rebuttal must be 10–80 words (got ${wordCount})`,
        },
        400
      );
    }

    const targetError = validateRebuttalTarget(
      ctx.argumentRows,
      ctx.enemyPlayerId,
      body.targetArgumentId
    );
    if (targetError) {
      return c.json({ error: targetError }, 400);
    }
    const target = ctx.argumentRows!.find(
      (r) => r.id === body.targetArgumentId
    )!;

    const judgeResult = await judgeArgument({
      topic: ctx.game.topic,
      position: ctx.position,
      argument: submitted,
      history: ctx.history,
      rebuttalTarget: target.content,
    });

    const result = await finalizeRebuttal({
      ctx,
      playerId: body.playerId,
      argument: submitted,
      judgeResult,
      targetArgumentId: body.targetArgumentId,
    });

    return c.json(result);
  } catch (err) {
    if (err instanceof EmptyAIResponseError) {
      console.error("Rebuttal error:", err.message);
      return c.json(
        { error: "AI tidak memberi jawaban. Coba kirim sanggahan lagi." },
        503
      );
    }
    const msg = err instanceof Error ? err.message : String(err);
    console.error("Rebuttal error:", msg);
    return c.json({ error: `Failed to resolve rebuttal: ${msg}` }, 500);
  }
});

export { resolveTurnRouter };
