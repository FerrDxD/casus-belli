import { Hono } from "hono";
import { judgeArgument } from "../services/ai.js";

const judgeRouter = new Hono();

// POST /api/judge — evaluate an argument
judgeRouter.post("/", async (c) => {
  try {
    const body = await c.req.json<{
      topic: string;
      position: "pro" | "contra";
      argument: string;
      history?: Array<{ player: string; content: string }>;
    }>();

    if (!body.topic || !body.position || !body.argument) {
      return c.json(
        { error: "topic, position, and argument are required" },
        400
      );
    }

    if (body.argument.split(" ").length < 10) {
      return c.json(
        { error: "Argument too short — minimum 20 words" },
        400
      );
    }

    const result = await judgeArgument({
      topic: body.topic,
      position: body.position,
      argument: body.argument,
      history: body.history || [],
    });

    return c.json(result);
  } catch (err) {
    console.error("Judge error:", err);
    return c.json({ error: "AI Judge failed to evaluate argument" }, 500);
  }
});

export { judgeRouter };
