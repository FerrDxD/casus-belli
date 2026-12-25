import { Hono } from "hono";
import { cors } from "hono/cors";
import { serve } from "@hono/node-server";
import { env, describeAIConfig, getAIConfig } from "./config.js";
import { gamesRouter } from "./routes/games.js";
import { judgeRouter } from "./routes/judge.js";
import { resolveTurnRouter } from "./routes/resolveTurn.js";

const app = new Hono();

// CORS — allow frontend origin
app.use(
  "/*",
  cors({
    origin: [env.FRONTEND_URL, "http://localhost:5173", "http://localhost:4173"],
    allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowHeaders: ["Content-Type", "Authorization"],
    credentials: true,
    // Cache CORS preflights so POST turns do not pay an extra OPTIONS round-trip.
    maxAge: 86400,
  })
);

// Health check
app.get("/health", (c) => {
  const ai = getAIConfig();
  return c.json({
    status: "ok",
    timestamp: new Date().toISOString(),
    ai: { provider: ai.provider, model: ai.model || null },
  });
});

// API routes
app.route("/api/games", gamesRouter);
app.route("/api/judge", judgeRouter);
app.route("/api/resolve-turn", resolveTurnRouter);

// Start server
const port = parseInt(env.PORT, 10);
console.log(`🏰 Casus Belli backend running on http://localhost:${port}`);
console.log(`🤖 AI provider: ${describeAIConfig()}`);

serve({
  fetch: app.fetch,
  port,
});

export default app;
