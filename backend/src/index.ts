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
    allowHeaders: ["Content-Type"],
    credentials: false,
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
interface RumPayload {
  lcp?: number;
  cls?: number;
  inp?: number;
  ttfb?: number;
  path?: string;
  connection?: string;
  viewport?: string;
  ts?: string;
}

const RUM_ALLOWED_KEYS: (keyof RumPayload)[] = [
  "lcp", "cls", "inp", "ttfb", "path", "connection", "viewport", "ts",
];
const RUM_MAX_PAYLOAD_BYTES = 1024;

app.post("/api/vitals", async (c) => {
  try {
    const raw = await c.req.text();
    if (raw.length > RUM_MAX_PAYLOAD_BYTES) {
      return c.body(null, 204);
    }
    const rawPayload = JSON.parse(raw);
    if (typeof rawPayload !== "object" || rawPayload === null) {
      return c.body(null, 204);
    }
    // Filter to only allowed keys; remove any unexpected fields.
    const rawObj = rawPayload as Record<string, string | number>;
    const filtered: Record<string, string | number> = {};
    for (const key of RUM_ALLOWED_KEYS) {
      if (key in rawObj) {
        const val = rawObj[key];
        const expectedType = RUM_ALLOWED_KEYS.includes(key) ? key : null;
        // Validate type matches expected
        if (
          expectedType &&
          ((expectedType === "path" || expectedType === "connection" || expectedType === "viewport" || expectedType === "ts") &&
            typeof val === "string" ||
           (expectedType === "lcp" || expectedType === "cls" || expectedType === "inp" || expectedType === "ttfb") &&
            typeof val === "number")
        ) {
          filtered[key] = val;
        }
      }
    }
    console.log(JSON.stringify({ type: "rum", ...filtered }));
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
