import { Hono } from "hono";
import { generateOpponentArgument } from "../services/ai.js";

const opponentRouter = new Hono();

// POST /api/opponent — generate AI counter-argument
opponentRouter.post("/", async (c) => {
  try {
    const body = await c.req.json<{
      topic: string;
      opponentArgument: string;
      history?: Array<{ player: string; content: string }>;
    }>();

    if (!body.topic || !body.opponentArgument) {
      return c.json(
        { error: "topic and opponentArgument are required" },
        400
      );
    }

    const argument = await generateOpponentArgument({
      topic: body.topic,
      opponentArgument: body.opponentArgument,
      history: body.history || [],
    });

    return c.json({ argument });
  } catch (err) {
    console.error("Opponent error:", err);
    return c.json({ error: "AI Opponent failed to generate argument" }, 500);
  }
});

export { opponentRouter };
