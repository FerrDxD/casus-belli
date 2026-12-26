/**
 * Simple authentication endpoints for Casus Belli
 *
 * SETUP:
 * 1. Add to backend/.env:
 *    JWT_SECRET=your-long-random-secret-key-here-change-in-production
 *
 * USAGE:
 * - POST /api/auth/register: Create account
 * - POST /api/auth/login: Get token
 * - Use token: Authorization: Bearer <token>
 */

import { Hono } from "hono";
import { generateToken, verifyToken } from "../middleware/auth.js";

const authRouter = new Hono();

// Simple in-memory user store (replace with database in production)
// For now, we just need to track user IDs
const userStore = new Map<string, string>(); // email -> userId

// POST /api/auth/register - Register a new account
authRouter.post("/register", async (c) => {
  try {
    const body = await c.req.json<{ email: string; displayName?: string }>();
    
    if (!body.email) {
      return c.json({ error: "Email is required" }, 400);
    }
    
    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(body.email)) {
      return c.json({ error: "Invalid email format" }, 400);
    }
    
    // Check if already exists
    if (userStore.has(body.email)) {
      // Return existing user - idempotent
      const userId = userStore.get(body.email)!;
      const token = generateToken({ userId, playerId: userId }); // temporary
      return c.json({ token, user: { email: body.email, displayName: body.displayName || "Player" } });
    }
    
    // Create new user
    const userId = crypto.randomUUID();
    userStore.set(body.email, userId);
    
    // Generate token
    const token = generateToken({ userId, playerId: userId });
    
    return c.json({ 
      token, 
      user: { 
        id: userId, 
        email: body.email, 
        displayName: body.displayName || "Player" 
      } 
    });
  } catch (error) {
    console.error("Register error:", error);
    return c.json({ error: "Registration failed" }, 500);
  }
});

// POST /api/auth/login - Login and get token
authRouter.post("/login", async (c) => {
  try {
    const body = await c.req.json<{ email: string }>();
    
    if (!body.email) {
      return c.json({ error: "Email is required" }, 400);
    }
    
    const userId = userStore.get(body.email);
    
    if (!userId) {
      return c.json({ error: "User not found. Please register first." }, 404);
    }
    
    // Generate token
    const token = generateToken({ userId, playerId: userId });
    
    return c.json({ token });
  } catch (error) {
    console.error("Login error:", error);
    return c.json({ error: "Login failed" }, 500);
  }
});

// GET /api/auth/validate - Validate current token
authRouter.get("/validate", (c) => {
  const authHeader = c.req.header("Authorization");
  
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return c.json({ valid: false, error: "No token provided" });
  }
  
  const token = authHeader.substring("Bearer ".length);
  const session = verifyToken(token);
  
  if (!session) {
    return c.json({ valid: false, error: "Invalid or expired token" });
  }
  
  return c.json({ valid: true, session });
});

// GET /api/auth/me - Get current user info
authRouter.get("/me", (c) => {
  const authHeader = c.req.header("Authorization");
  
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return c.json({ error: "Not authenticated" }, 401);
  }
  
  const token = authHeader.substring("Bearer ".length);
  const session = verifyToken(token);
  
  if (!session) {
    return c.json({ error: "Invalid or expired token" }, 401);
  }
  
  return c.json({ 
    user: { 
      id: session.userId, 
      playerId: session.playerId 
    } 
  });
});

export { authRouter };