/**
 * Simple JWT-based authentication middleware for Casus Belli
 *
 * SETUP:
 * 1. Add to backend/.env:
 *    JWT_SECRET=your-long-random-secret-key-here-change-in-production
 *
 * USAGE:
 * - Frontend sends: Authorization: Bearer <jwt-token>
 * - Token contains: { userId, playerId, exp }
 */

import { Context, Next } from "hono";
import jwt from "jsonwebtoken";

// JWT secret from environment
const JWT_SECRET = process.env.JWT_SECRET;
const JWT_EXPIRES_IN: jwt.SignOptions["expiresIn"] = 
  (process.env.JWT_EXPIRES_IN as jwt.SignOptions["expiresIn"]) || "7d";

if (!JWT_SECRET) {
  console.warn("⚠️  JWT_SECRET not set in environment. Auth will not work properly.");
}

// Player session payload
export interface PlayerSession {
  userId: string;
  playerId: string;
  exp: number;
}

// Symbol key for session storage
const SESSION_KEY = Symbol("session");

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
  } catch (error) {
    return null;
  }
}

// Middleware to protect routes
export function requireAuth() {
  return async (c: Context, next: Next) => {
    // Skip auth if JWT_SECRET not configured (development/test)
    if (!JWT_SECRET) {
      await next();
      return;
    }
    
    const authHeader = c.req.header("Authorization");
    
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return c.json({ error: "Authentication required. Provide Bearer token." }, 401);
    }
    
    const token = authHeader.substring("Bearer ".length);
    const session = verifyToken(token);
    
    if (!session) {
      return c.json({ error: "Invalid or expired token" }, 401);
    }
    
    // Store session in a weak map
    const sessionMap = c.get("__auth_session") as Map<symbol, PlayerSession> || new Map();
    sessionMap.set(SESSION_KEY, session);
    c.set("__auth_session", sessionMap);
    await next();
  };
}

// Get session from context (helper for route handlers)
export function getSession(c: Context): PlayerSession | null {
  const sessionMap = c.get("__auth_session") as Map<symbol, PlayerSession> | undefined;
  return sessionMap?.get(SESSION_KEY) || null;
}