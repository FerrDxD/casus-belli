import { Hono } from "hono";
import { db } from "../db/client.js";
import { games, kingdomState, argumentsTable } from "../db/schema.js";
import { eq, and } from "drizzle-orm";
import { judgeArgument } from "../services/ai.js";
import { calculateCombat } from "../services/combat.js";

const resolveTurnRouter = new Hono();

// POST /api/resolve-turn — submit argument, judge it, calculate damage, update state
resolveTurnRouter.post("/", async (c) => {
  try {
    const body = await c.req.json<{
      gameId: string;
      playerId: string;
      argument: string;
    }>();

    if (!body.gameId || !body.playerId || !body.argument) {
      return c.json({ error: "gameId, playerId, and argument are required" }, 400);
    }

    const wordCount = body.argument.trim().split(/\s+/).length;
    if (wordCount < 20) {
      return c.json({ error: `Argument too short: ${wordCount} words (minimum 20)` }, 400);
    }

    // 1. Load game state
    const [game] = await db
      .select()
      .from(games)
      .where(eq(games.id, body.gameId));

    if (!game) {
      return c.json({ error: "Game not found" }, 404);
    }
    if (game.status !== "active") {
      return c.json({ error: "Game is not active" }, 400);
    }
    if (game.currentTurn !== body.playerId) {
      return c.json({ error: "Not your turn" }, 403);
    }

    // 2. Load kingdom states
    const kingdoms = await db
      .select()
      .from(kingdomState)
      .where(eq(kingdomState.gameId, body.gameId));

    const myKingdom = kingdoms.find((k) => k.playerId === body.playerId);
    const enemyPlayerId =
      game.player1Id === body.playerId ? game.player2Id! : game.player1Id;
    const enemyKingdom = kingdoms.find((k) => k.playerId === enemyPlayerId);

    if (!myKingdom || !enemyKingdom) {
      return c.json({ error: "Kingdom state not found" }, 500);
    }

    // 3. Load argument history
    const argHistory = await db
      .select()
      .from(argumentsTable)
      .where(eq(argumentsTable.gameId, body.gameId));

    const history = argHistory.map((a) => ({
      player: a.playerId === game.player1Id ? game.player1KingdomName : game.player2KingdomName,
      content: a.content,
    }));

    // 4. Determine position (pro = player1 is pro side for MVP)
    const position: "pro" | "contra" =
      body.playerId === game.player1Id ? "pro" : "contra";

    // 5. Judge the argument
    const judgeResult = await judgeArgument({
      topic: game.topic,
      position,
      argument: body.argument,
      history,
    });

    // 6. Calculate combat
    const combat = calculateCombat(judgeResult, myKingdom.artilleryCooldown);

    // 7. Update enemy HP and territory
    const newEnemyHp = Math.max(0, enemyKingdom.hp - combat.totalDamage);
    const territoryShift = combat.totalDamage * 0.3; // % territory gained per damage point
    const newMyTerritory = Math.min(
      100,
      myKingdom.territoryPercent + territoryShift
    );
    const newEnemyTerritory = Math.max(
      0,
      enemyKingdom.territoryPercent - territoryShift
    );

    // 8. Update artillery cooldown
    const newArtilleryCooldown = combat.artilleryTriggered
      ? 3
      : Math.max(0, myKingdom.artilleryCooldown - 1);

    // 9. Determine next turn and round
    const isPlayer1 = body.playerId === game.player1Id;
    // player2Id is always a real UUID (never null or "ai") since the games.ts fix
    const nextTurn = isPlayer1 ? game.player2Id! : game.player1Id;
    const newRound = !isPlayer1 ? game.roundNumber + 1 : game.roundNumber;

    // 10. Check win condition
    let newStatus: "active" | "finished" = "active";
    if (newEnemyHp <= 0 || newRound > game.maxRounds) {
      newStatus = "finished";
    }

    // 11. Persist all updates in parallel
    await Promise.all([
      // Save argument record
      db.insert(argumentsTable).values({
        gameId: body.gameId,
        playerId: body.playerId,
        roundNumber: game.roundNumber,
        content: body.argument,
        scoreLogika: judgeResult.logika,
        scoreFactual: judgeResult.faktual,
        scoreRelevansi: judgeResult.relevansi,
        scoreRetorika: judgeResult.retorika,
        explicitlyCountersPrevious: judgeResult.explicitly_counters_previous,
        reasoning: judgeResult.reasoning,
        flaggedFallacy: judgeResult.flagged_fallacy,
        unitTriggered: combat.unitTriggered,
        damageDealt: combat.totalDamage,
      }),
      // Update my kingdom cooldown + territory
      db
        .update(kingdomState)
        .set({
          artilleryCooldown: newArtilleryCooldown,
          territoryPercent: newMyTerritory,
        })
        .where(
          and(
            eq(kingdomState.gameId, body.gameId),
            eq(kingdomState.playerId, body.playerId)
          )
        ),
      // Update enemy HP + territory
      db
        .update(kingdomState)
        .set({
          hp: newEnemyHp,
          territoryPercent: newEnemyTerritory,
        })
        .where(
          and(
            eq(kingdomState.gameId, body.gameId),
            eq(kingdomState.playerId, enemyPlayerId)
          )
        ),
      // Update game turn + round + status
      db
        .update(games)
        .set({
          currentTurn: nextTurn,
          roundNumber: newRound,
          status: newStatus,
        })
        .where(eq(games.id, body.gameId)),
    ]);

    return c.json({
      judgeResult,
      combat,
      newEnemyHp,
      newMyTerritory,
      newEnemyTerritory,
      newRound,
      nextTurn,
      gameStatus: newStatus,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("Resolve turn error:", msg);
    return c.json({ error: `Failed to resolve turn: ${msg}` }, 500);
  }
});

export { resolveTurnRouter };
