import { Hono, Context } from "hono";
import { cors } from "hono/cors";
import { serve } from "@hono/node-server";
import { env, describeAIConfig, getAIConfig } from "./config.js";
import { gamesRouter } from "./routes/games.js";
import { judgeRouter } from "./routes/judge.js";
import { resolveTurnRouter } from "./routes/resolveTurn.js";
import { authRouter } from "./routes/auth.js";
import { requireAuth, resolveIdentity } from "./middleware/auth.js";

const app = new Hono();

// Simple in-memory rate limiter for AI-costly endpoints.
// For Vercel serverless, consider migrating to Redis-backed or Cloudflare-based rate limiting.
// This provides baseline protection against DoS and AI cost exhaustion.
interface RateEntry { count: number; resetTime: number; }
const rateLimiter = new Map<string, RateEntry | undefined>();

function rateLimit(options: { windowSec: number; maxRequests: number }) {
  return async (c: Context, next: () => Promise<void>) => {
    const ip = c.req.header("x-forwarded-for")?.split(",")[0]?.trim()
      || c.req.header("cf-connecting-ip")
      || "unknown";
    
    const key = `${ip}:${c.req.path}`;
    const store = rateLimiter.get(key);
    const now = Date.now();
    const windowMs = options.windowSec * 1000;
    
    if (store && store.resetTime > now) {
      if (store.count >= options.maxRequests) {
        return c.json({ error: "Rate limit exceeded" }, 429);
      }
      rateLimiter.set(key, { count: store.count + 1, resetTime: store.resetTime });
    } else {
      rateLimiter.set(key, { count: 1, resetTime: now + windowMs });
    }
    
    const currentCount = store?.count || 0;
    c.header("X-RateLimit-Remaining", String(Math.max(0, options.maxRequests - currentCount)));
    await next();
  };
}

// CORS — allow frontend origin
app.use(
  "/*",
  cors({
    origin: [env.FRONTEND_URL, "http://localhost:5173", "http://localhost:4173"],
    allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowHeaders: ["Content-Type", "Authorization", "X-Guest-Session"],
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
// Apply rate limiting to AI-costly endpoints to prevent abuse.
// For Vercel serverless, consider migrating to Redis-backed rate limiting.
app.use("/api/judge", rateLimit({ windowSec: 300, maxRequests: 10 }));
app.use("/api/resolve-turn", rateLimit({ windowSec: 60, maxRequests: 10 }));

// Resolve caller identity (Bearer token or guest session) for every API route.
app.use("/api/*", resolveIdentity);

// Auth routes - no authentication required (identity is resolved above)
app.route("/api/auth", authRouter);

// Protected API routes - require Bearer token OR guest session
// Guest-first: anyone can play as a guest, progress is tied to the guest session
app.use("/api/games", requireAuth({ guestAllowed: true }));
app.use("/api/games/:id", requireAuth({ guestAllowed: true }));
app.use("/api/judge", requireAuth({ guestAllowed: true }));
app.use("/api/resolve-turn", requireAuth({ guestAllowed: true }));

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
