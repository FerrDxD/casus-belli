import { Hono } from "hono";
import { getSession } from "../middleware/auth.js";
import { db } from "../db/client.js";
import { games, kingdomState, users } from "../db/schema.js";
import { eq } from "drizzle-orm";
import { randomInt, randomUUID } from "node:crypto";

const gamesRouter = new Hono();

/**
 * A logged-in player's kingdom name is locked to the one set at registration;
 * guests (or legacy accounts without a stored name) keep the free-form name
 * from the request body.
 */
export function resolvePlayer1KingdomName(
  accountKingdomName: string | null | undefined,
  bodyKingdomName: string
): string {
  const locked = accountKingdomName?.trim();
  return locked ? locked : bodyKingdomName;
}

// POST /api/games — create a new game
gamesRouter.post("/", async (c) => {
  try {
    const body = await c.req.json<{
      topic: string;
      player1KingdomName: string;
      player2KingdomName?: string;
      player1KingdomColor?: string;
      player2KingdomColor?: string;
      mode?: "pvp" | "pvai";
      maxRounds?: number;
    }>();

    if (!body.topic || !body.player1KingdomName) {
      return c.json({ error: "topic and player1KingdomName are required" }, 400);
    }

    // The client slider offers 4..20 rounds. Ignore anything invalid instead
    // of persisting a value that would end the game immediately or never.
    const requestedRounds = Number(body.maxRounds);
    const maxRounds =
      Number.isFinite(requestedRounds) && requestedRounds >= 4
        ? Math.min(20, Math.round(requestedRounds))
        : 10;

    const player1Id = randomUUID();
    // Always generate a real UUID — even for AI player in pvai mode.
    // Never use the string "ai" because player_id is a UUID column.
    const player2Id = randomUUID();

    // Tie the game to the caller's account or guest session (if any) so it can
    // be listed or claimed after a guest → account upgrade.
    const ownerUserId = getSession(c)?.userId ?? null;
    const guestSessionId = ownerUserId ? null : c.get("guestSessionId") ?? null;

    // Lock the kingdom name to the account's registered name when logged in,
    // regardless of what the client sent.
    let accountKingdomName: string | null = null;
    if (ownerUserId) {
      const [account] = await db
        .select({ kingdomName: users.kingdomName })
        .from(users)
        .where(eq(users.id, ownerUserId));
      accountKingdomName = account?.kingdomName ?? null;
    }
    const player1KingdomName = resolvePlayer1KingdomName(
      accountKingdomName,
      body.player1KingdomName
    );

    // Roll the player's debate side on the server. The client spin only
    // animates toward this stored value, so the spin, the judge prompt, the
    // AI opponent and the in-game banner always agree. Player 1 still takes
    // the first turn regardless of side.
    const player1Position: "pro" | "contra" =
      randomInt(2) === 0 ? "pro" : "contra";

    const [game] = await db
      .insert(games)
      .values({
        topic: body.topic,
        mode: body.mode || "pvai",
        // pvai starts immediately active — no waiting room needed.
        // pvp would stay 'waiting' until the second player joins.
        status: (body.mode === "pvp") ? "waiting" : "active",
        player1Position,
        player1Id,
        player2Id,
        player1KingdomName,
        player2KingdomName: body.player2KingdomName || "Kingdom of the AI",
        player1KingdomColor: body.player1KingdomColor || "#e74c3c",
        player2KingdomColor: body.player2KingdomColor || "#3498db",
        currentTurn: player1Id,
        maxRounds,
        ownerUserId,
        guestSessionId,
      })
      .returning();

    // Create kingdom states for both sides and return them immediately, so the
    // client can start the battle without a second GET /api/games/:id trip.
    const kingdoms = await db
      .insert(kingdomState)
      .values([
        {
          gameId: game.id,
          playerId: player1Id,
          hp: 100,
          territoryPercent: 50,
          artilleryCooldown: 0,
          unitsOnField: [],
        },
        {
          gameId: game.id,
          playerId: player2Id,
          hp: 100,
          territoryPercent: 50,
          artilleryCooldown: 0,
          unitsOnField: [],
        },
      ])
      .returning();

    return c.json({ game, player1Id, player2Id, kingdoms });
  } catch (err) {
    console.error("Error creating game:", err);
    return c.json({ error: "Failed to create game" }, 500);
  }
});

// GET /api/games/:id — get full game state
// Optional query param: playerId - verifies requester is player1 or player2 of the game
// This is a defense-in-depth measure; full security requires proper authentication.
gamesRouter.get("/:id", async (c) => {
  try {
    const gameId = c.req.param("id");
    const requesterPlayerId = c.req.query("playerId") as string | undefined;
    // Fetch both rows in parallel: they only depend on gameId, not each other.
    const [[game], kingdoms] = await Promise.all([
      db.select().from(games).where(eq(games.id, gameId)),
      db
        .select()
        .from(kingdomState)
        .where(eq(kingdomState.gameId, gameId)),
    ]);

    if (!game) {
      return c.json({ error: "Game not found" }, 404);
    }

    // Defense-in-depth: verify ownership if playerId is provided.
    // Without proper authentication, this checks that the requester
    // is one of the two players of this game.
    if (requesterPlayerId) {
      const isOwner = requesterPlayerId === game.player1Id || requesterPlayerId === game.player2Id;
      if (!isOwner) {
        return c.json({ error: "Forbidden: not a participant of this game" }, 403);
      }
    }

    return c.json({ game, kingdoms });
  } catch (err) {
    console.error("Error fetching game:", err);
    return c.json({ error: "Failed to fetch game" }, 500);
  }
});

export { gamesRouter };
