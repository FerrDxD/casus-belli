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

// Lightweight request tracing: one structured log line per API request plus a
// Server-Timing header the browser can read in DevTools / RUM.
app.use("/api/*", async (c, next) => {
  const startedAt = performance.now();
  await next();
  const durationMs = Math.round((performance.now() - startedAt) * 10) / 10;
  c.header("Server-Timing", `app;dur=${durationMs}`);
  console.log(
    JSON.stringify({
      type: "request",
      method: c.req.method,
      path: c.req.path,
      status: c.res.status,
      durationMs,
    })
  );
});

// Real User Monitoring sink. The frontend sends LCP / CLS / INP here with
// sendBeacon on page hide; Vercel runtime logs retain the structured entries.
app.post("/api/vitals", async (c) => {
  try {
    const payload = JSON.parse(await c.req.text());
    console.log(JSON.stringify({ type: "rum", ...payload }));
  } catch {
    // Ignore malformed beacons; telemetry must never break the app.
  }
  return c.body(null, 204);
});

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
