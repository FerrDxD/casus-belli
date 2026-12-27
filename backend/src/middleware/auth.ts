/**
 * JWT authentication middleware with Guest session support.
 *
 * Identity resolution happens once per request in `resolveIdentity` (mounted
 * on `/api/*`):
 *   1. A valid `Authorization: Bearer <jwt>` identifies a registered user.
 *   2. Otherwise an `X-Guest-Session` header (or `guest_session` cookie) is
 *      resolved to a guest session row and marks the request as guest.
 *   3. Otherwise the request is anonymous.
 *
 * `requireAuth` then simply enforces whether anonymous/guest access is allowed.
 */

import { randomUUID } from "node:crypto";
import { Context, Next } from "hono";
import jwt from "jsonwebtoken";
import { db } from "../db/client.js";
import { guestSessions } from "../db/schema.js";
import { eq } from "drizzle-orm";

// JWT secret from environment
const JWT_SECRET = process.env.JWT_SECRET;
const JWT_EXPIRES_IN: jwt.SignOptions["expiresIn"] =
  (process.env.JWT_EXPIRES_IN as jwt.SignOptions["expiresIn"]) || "7d";

if (!JWT_SECRET) {
  console.warn("⚠️  JWT_SECRET not set in environment. Auth will not work properly.");
}

const BEARER_PREFIX = "Bearer ";
const GUEST_COOKIE_RE = /(?:^|;\s*)guest_session=([^;]+)/;
const MAX_GUEST_ID_LENGTH = 128;

// Player session payload (exp is filled in by jsonwebtoken on verify)
export interface PlayerSession {
  userId: string;
  playerId: string;
  exp: number;
}

// Generate a new JWT token for a player
export function generateToken(payload: { userId: string; playerId: string }): string {
  if (!JWT_SECRET) {
    throw new Error("JWT_SECRET not configured");
  }
  return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
}

// Verify and decode a JWT token
export function verifyToken(token: string): PlayerSession | null {
  try {
    if (!JWT_SECRET) return null;
    const decoded = jwt.verify(token, JWT_SECRET) as PlayerSession;
    return decoded;
  } catch {
    return null;
  }
}

function readGuestSessionId(c: Context): string | undefined {
  const header = c.req.header("X-Guest-Session");
  const cookie = c.req.header("Cookie")?.match(GUEST_COOKIE_RE)?.[1];
  const raw = header || (cookie ? decodeURIComponent(cookie) : undefined);
  const value = raw?.trim();
  if (!value || value.length > MAX_GUEST_ID_LENGTH) return undefined;
  return value;
}

/**
 * Resolve the caller identity for every API request.
 * Never rejects a request by itself; it only annotates the context so that
 * public routes, guest routes and authenticated routes all see the same state.
 */
export async function resolveIdentity(c: Context, next: Next) {
  const authHeader = c.req.header("Authorization");

  if (authHeader && authHeader.startsWith(BEARER_PREFIX)) {
    const session = verifyToken(authHeader.substring(BEARER_PREFIX.length));
    if (session) {
      c.session = session;
      c.set("isAuthenticated", true);
    }
    // An invalid/expired token is intentionally NOT treated as a guest here:
    // requireAuth will reject it so the client can clear the stale token.
    await next();
    return;
  }

  const guestSessionId = readGuestSessionId(c);
  if (guestSessionId) {
    try {
      // Create the guest session row on first contact, otherwise bump activity.
      const existing = await db
        .select({ id: guestSessions.id })
        .from(guestSessions)
        .where(eq(guestSessions.sessionId, guestSessionId))
        .limit(1);

      if (existing.length === 0) {
        await db
          .insert(guestSessions)
          .values({ id: randomUUID(), sessionId: guestSessionId });
      } else {
        await db
          .update(guestSessions)
          .set({ lastActivity: new Date() })
          .where(eq(guestSessions.sessionId, guestSessionId));
      }
      c.set("isGuest", true);
      c.set("guestSessionId", guestSessionId);
    } catch (err) {
      // Identity enrichment must not take public endpoints down when the DB
      // is unreachable; protected endpoints will still enforce auth.
      console.error("Failed to resolve guest session:", err);
    }
  }

  await next();
}

// Middleware to protect routes
// Options: guestAllowed - izin akses sebagai guest
export function requireAuth(options: { guestAllowed?: boolean } = {}) {
  const { guestAllowed = true } = options;

  return async (c: Context, next: Next) => {
    const isProduction = process.env.NODE_ENV === "production";

    // Without JWT_SECRET no token can ever be verified. Keep local/test setups
    // usable, but never fail open in production.
    if (!JWT_SECRET) {
      if (isProduction) {
        return c.json({ error: "Authentication is not configured" }, 500);
      }
      await next();
      return;
    }

    const authHeader = c.req.header("Authorization");
    const hasBearer = !!authHeader && authHeader.startsWith(BEARER_PREFIX);

    if (hasBearer) {
      const session = c.session;
      if (session) {
        c.set("isAuthenticated", true);
        await next();
        return;
      }
      // Stale or tampered token: reject even if a guest session is present so
      // the client knows to drop the token and retry as a guest.
      return c.json(
        {
          requiresAuth: true,
          guestAllowed,
          message: "Sesi tidak valid",
        },
        401
      );
    }

    if (guestAllowed) {
      await next();
      return;
    }

    return c.json(
      {
        requiresAuth: true,
        guestAllowed,
        message: "Masuk untuk mengakses fitur ini",
      },
      401
    );
  };
}

// Get session from context (helper for route handlers)
export function getSession(c: Context): PlayerSession | null {
  return c.session || null;
}

// Check if current user is guest
export function isGuest(c: Context): boolean {
  return !!(c.get("isGuest") && !c.get("isAuthenticated"));
}

// The player id used to own games: the user id when logged in, otherwise the
// guest session id. Returns null for anonymous callers.
export function getOwnerId(c: Context): string | null {
  if (c.session?.userId) return c.session.userId;
  const guestSessionId = c.get("guestSessionId");
  return guestSessionId || null;
}
