/**
 * Authentication endpoints with Guest → Login upgrade flow
 */

import { randomUUID } from "node:crypto";
import { Hono, Context } from "hono";
import { generateToken, getSession } from "../middleware/auth.js";
import { hashPassword, verifyPassword } from "../lib/password.js";
import { db } from "../db/client.js";
import { users, guestSessions } from "../db/schema.js";
import { eq } from "drizzle-orm";

const authRouter = new Hono();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 8;

type UserRow = typeof users.$inferSelect;

function serializeUser(user: UserRow) {
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    kingdomName: user.kingdomName,
    kingdomColor: user.kingdomColor,
  };
}

/**
 * Bind the caller's guest session to a user so guest progress follows the
 * account. Accepts an explicit id in the body, otherwise uses the resolved
 * X-Guest-Session identity. No-op when there is no guest session.
 */
async function linkGuestSession(c: Context, userId: string, explicitId?: string) {
  const guestSessionId = explicitId || c.get("guestSessionId");
  if (!guestSessionId || typeof guestSessionId !== "string" || guestSessionId.length > 128) {
    return;
  }

  const existing = await db
    .select({ id: guestSessions.id })
    .from(guestSessions)
    .where(eq(guestSessions.sessionId, guestSessionId))
    .limit(1);

  if (existing.length > 0) {
    await db
      .update(guestSessions)
      .set({ userId, lastActivity: new Date() })
      .where(eq(guestSessions.sessionId, guestSessionId));
  } else {
    await db
      .insert(guestSessions)
      .values({ id: randomUUID(), sessionId: guestSessionId, userId });
  }
}

// POST /api/auth/register - Register akun baru
authRouter.post("/register", async (c) => {
  try {
    const body = await c.req.json<{
      email: string;
      displayName: string;
      kingdomName?: string;
      password: string;
      upgradeFromGuest?: string;
    }>();

    const email = body.email?.trim().toLowerCase();
    const displayName = body.displayName?.trim();
    const password = body.password ?? "";

    if (!email || !displayName) {
      return c.json({ error: "Email dan nama panggilan wajib" }, 400);
    }

    if (!EMAIL_RE.test(email)) {
      return c.json({ error: "Format email tidak valid" }, 400);
    }

    if (password.length < MIN_PASSWORD_LENGTH) {
      return c.json(
        { error: `Password minimal ${MIN_PASSWORD_LENGTH} karakter` },
        400
      );
    }

    // Email yang sudah terdaftar harus lewat /login — jangan pernah auto-login
    // tanpa verifikasi password.
    const existing = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (existing.length > 0) {
      return c.json({ error: "Email sudah terdaftar. Silakan masuk." }, 409);
    }

    const kingdomName = body.kingdomName?.trim() || "Kerajaan " + displayName;

    const [newUser] = await db
      .insert(users)
      .values({
        id: randomUUID(),
        email,
        displayName,
        kingdomName,
        kingdomColor: "#e74c3c",
        passwordHash: hashPassword(password),
      })
      .returning();

    await linkGuestSession(c, newUser.id, body.upgradeFromGuest);

    const token = generateToken({ userId: newUser.id, playerId: newUser.id });

    return c.json({
      token,
      user: serializeUser(newUser),
    });
  } catch (error) {
    console.error("Register error:", error);
    return c.json({ error: "Pendaftaran gagal" }, 500);
  }
});

// POST /api/auth/login - Masuk dengan email + password
authRouter.post("/login", async (c) => {
  try {
    const body = await c.req.json<{
      email: string;
      password: string;
      upgradeFromGuest?: string;
    }>();

    const email = body.email?.trim().toLowerCase();
    const password = body.password ?? "";

    if (!email || !password) {
      return c.json({ error: "Email dan password wajib diisi" }, 400);
    }

    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    // Same generic message for unknown email and wrong password.
    if (!user || !verifyPassword(password, user.passwordHash)) {
      return c.json({ error: "Email atau password salah" }, 401);
    }

    await linkGuestSession(c, user.id, body.upgradeFromGuest);

    const token = generateToken({ userId: user.id, playerId: user.id });

    return c.json({
      token,
      user: serializeUser(user),
    });
  } catch (error) {
    console.error("Login error:", error);
    return c.json({ error: "Login gagal" }, 500);
  }
});

// GET /api/auth/status - Cek status login/guest
authRouter.get("/status", (c) => {
  const session = getSession(c);

  if (session) {
    return c.json({
      authenticated: true,
      type: "user",
      userId: session.userId,
    });
  }

  const guestSessionId = c.get("guestSessionId");
  if (guestSessionId) {
    return c.json({
      authenticated: false,
      type: "guest",
      guestSessionId,
    });
  }

  return c.json({ authenticated: false, type: "none" });
});

// GET /api/auth/validate - Validate current token
authRouter.get("/validate", (c) => {
  const session = getSession(c);

  if (!session) {
    return c.json({ valid: false, error: "Invalid or expired token" });
  }

  return c.json({ valid: true, session });
});

// GET /api/auth/me - Get current user info
authRouter.get("/me", async (c) => {
  const session = getSession(c);

  if (!session) {
    return c.json({ error: "Not authenticated" }, 401);
  }

  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.id, session.userId))
    .limit(1);

  if (!user) {
    return c.json({ error: "User not found" }, 404);
  }

  return c.json({ user: serializeUser(user) });
});

export { authRouter };
