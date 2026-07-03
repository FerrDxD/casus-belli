import { Hono } from "hono";
import { db } from "../db/client.js";
import { games, kingdomState } from "../db/schema.js";
import { eq } from "drizzle-orm";
import { v4 as uuidv4 } from "uuid";

const gamesRouter = new Hono();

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

    const player1Id = uuidv4();
    // Always generate a real UUID — even for AI player in pvai mode.
    // Never use the string "ai" because player_id is a UUID column.
    const player2Id = uuidv4();

    const [game] = await db
      .insert(games)
      .values({
        topic: body.topic,
        mode: body.mode || "pvai",
        // pvai starts immediately active — no waiting room needed.
        // pvp would stay 'waiting' until the second player joins.
        status: (body.mode === "pvp") ? "waiting" : "active",
        player1Id,
        player2Id,
        player1KingdomName: body.player1KingdomName,
        player2KingdomName: body.player2KingdomName || "Kingdom of the AI",
        player1KingdomColor: body.player1KingdomColor || "#e74c3c",
        player2KingdomColor: body.player2KingdomColor || "#3498db",
        currentTurn: player1Id,
        maxRounds: body.maxRounds || 10,
      })
      .returning();

    // Create kingdom states for both sides
    await db.insert(kingdomState).values([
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
    ]);

    return c.json({ game, player1Id, player2Id });
  } catch (err) {
    console.error("Error creating game:", err);
    return c.json({ error: "Failed to create game" }, 500);
  }
});

// GET /api/games/:id — get full game state
gamesRouter.get("/:id", async (c) => {
  try {
    const gameId = c.req.param("id");
    const [game] = await db
      .select()
      .from(games)
      .where(eq(games.id, gameId));

    if (!game) {
      return c.json({ error: "Game not found" }, 404);
    }

    const kingdoms = await db
      .select()
      .from(kingdomState)
      .where(eq(kingdomState.gameId, gameId));

    return c.json({ game, kingdoms });
  } catch (err) {
    console.error("Error fetching game:", err);
    return c.json({ error: "Failed to fetch game" }, 500);
  }
});

export { gamesRouter };
