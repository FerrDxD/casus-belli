/**
 * Authentication endpoints with Guest → Login upgrade flow
 */

import { Hono } from "hono";
import { generateToken, verifyToken } from "../middleware/auth.js";
import { db } from "../db/client.js";
import { users, guestSessions } from "../db/schema.js";
import { eq } from "drizzle-orm";
import { randomUUID } from "node:crypto";

const authRouter = new Hono();

// Simple in-memory user store (replace with database in production)
// For now, we just need to track user IDs
const userStore = new Map<string, string>(); // email -> userId

/**
 * Middleware: Buat guest session jika belum ada
 */
authRouter.use("/*", async (c, next) => {
  const sessionId = c.req.header("X-Guest-Session") || 
    c.req.header("Cookie")?.match(/guest_session=([^;]+)/)?.[1] ||
    crypto.randomUUID();
  
  // Cek di database
  const existing = await db.select().from(guestSessions).where(eq(guestSessions.sessionId, sessionId)).limit(1);
  
  if (existing[0]) {
    if (existing[0].userId) {
      // Sudah di-upgrade ke user, set session
      const user = await db.select().from(users).where(eq(users.id, existing[0].userId)).limit(1);
      if (user[0]) {
        c.set("session", { userId: user[0].id, playerId: user[0].id });
      }
    } else {
      // Masih guest
      c.set("isGuest", true);
      c.set("guestSessionId", sessionId);
    }
  } else {
    // Buat guest session baru
    await db.insert(guestSessions).values({ 
      sessionId,
      userId: null 
    });
    c.set("isGuest", true);
    c.set("guestSessionId", sessionId);
  }
  
  await next();
});

// POST /api/auth/register - Register akun baru
authRouter.post("/register", async (c) => {
  try {
    const body = await c.req.json<{
      email: string;
      displayName: string;
      kingdomName?: string;
      password?: string;
      upgradeFromGuest?: string; // guest_session_id
    }>();
    
    if (!body.email || !body.displayName) {
      return c.json({ error: "Email dan nama panggilan wajib" }, 400);
    }
    
    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(body.email)) {
      return c.json({ error: "Format email tidak valid" }, 400);
    }
    
    // Cek apakah sudah ada
    const existing = await db.select().from(users).where(eq(users.email, body.email)).limit(1);
    
    let userId: string;
    
    if (existing[0]) {
      // User sudah ada - login langsung
      userId = existing[0].id;
    } else {
      // Buat user baru
      const [newUser] = await db.insert(users).values({
        email: body.email,
        displayName: body.displayName,
        kingdomName: body.kingdomName || "Kerajaan " + body.displayName,
      }).returning();
      userId = newUser.id;
    }
    
    // Jika ada guest session yang ingin di-upgrade, hubungkan ke user
    if (body.upgradeFromGuest) {
      await db.update(guestSessions)
        .set({ userId, lastActivity: new Date() })
        .where(eq(guestSessions.sessionId, body.upgradeFromGuest));
    }
    
    // Generate token
    const token = generateToken({ userId, playerId: userId });
    
    return c.json({ 
      token, 
      user: { 
        id: userId,
        email: body.email, 
        displayName: body.displayName,
        kingdomName: body.kingdomName || "Kerajaan " + body.displayName
      } 
    });
  } catch (error) {
    console.error("Register error:", error);
    return c.json({ error: "Pendaftaran gagal" }, 500);
  }
});

// GET /api/auth/status - Cek status login/guest
authRouter.get("/status", async (c) => {
  const authHeader = c.req.header("Authorization");
  const BEARER_PREFIX = "Bearer ";
  
  if (authHeader && authHeader.startsWith(BEARER_PREFIX)) {
    const token = authHeader.substring(BEARER_PREFIX.length);
    const session = verifyToken(token);
    
    if (session) {
      return c.json({ 
        authenticated: true, 
        type: "user",
        userId: session.userId 
      });
    }
  }
  
  const guestSessionId = c.req.header("X-Guest-Session");
  if (guestSessionId) {
    return c.json({ 
      authenticated: false,
      type: c.get("isGuest") ? "guest" : "none",
      guestSessionId: c.get("guestSessionId")
    });
  }
  
  return c.json({ authenticated: false, type: "none" });
});

// GET /api/auth/validate - Validate current token
authRouter.get("/validate", (c) => {
  const authHeader = c.req.header("Authorization");
  const BEARER_PREFIX = "Bearer ";
  
  if (!authHeader || !authHeader.startsWith(BEARER_PREFIX)) {
    return c.json({ valid: false, error: "No token provided" });
  }
  
  const token = authHeader.substring(BEARER_PREFIX.length);
  const session = verifyToken(token);
  
  if (!session) {
    return c.json({ valid: false, error: "Invalid or expired token" });
  }
  
  return c.json({ valid: true, session });
});

// GET /api/auth/me - Get current user info
authRouter.get("/me", async (c) => {
  const session = c.session as { userId: string } | undefined;
  
  if (!session) {
    return c.json({ error: "Not authenticated" }, 401);
  }
  
  const user = await db.select().from(users).where(eq(users.id, session.userId)).limit(1);
  
  if (!user[0]) {
    return c.json({ error: "User not found" }, 404);
  }
  
  return c.json({ 
    user: { 
      id: user[0].id, 
      email: user[0].email,
      displayName: user[0].displayName,
      kingdomName: user[0].kingdomName,
      kingdomColor: user[0].kingdomColor
    } 
  });
});

export { authRouter };