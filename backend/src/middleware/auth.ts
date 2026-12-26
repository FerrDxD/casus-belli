/**
 * JWT authentication middleware with Guest session support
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
// Options: guestAllowed - izin akses sebagai guest
export function requireAuth(options: { guestAllowed?: boolean } = {}) {
  const { guestAllowed = true } = options;
  
  return async (c: Context, next: Next) => {
    // Skip auth if JWT_SECRET not configured (development/test)
    if (!JWT_SECRET) {
      await next();
      return;
    }
    
    const authHeader = c.req.header("Authorization");
    
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      if (guestAllowed && c.get("isGuest")) {
        // Guest allowed - lanjutkan akses sebagai guest
        await next();
        return;
      }
      
      // Not authenticated - return guest mode info
      return c.json({ 
        requiresAuth: true, 
        guestAllowed,
        message: "Login untuk akses penuh (PvP, simpan progress)" 
      }, 401);
    }
    
    // Extract token - remove "Bearer " prefix
    const BEARER_PREFIX = "Bearer ";
    const token = authHeader.substring(BEARER_PREFIX.length);
    const session = verifyToken(token);
    
    if (!session) {
      if (guestAllowed && c.get("isGuest")) {
        await next();
        return;
      }
      return c.json({ 
        requiresAuth: true, 
        guestAllowed,
        message: "Sesi tidak valid" 
      }, 401);
    }
    
    // Store session in context
    c.session = session;
    c.set("isAuthenticated", true);
    await next();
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