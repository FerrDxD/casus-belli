import { config } from "dotenv";
config();

export const env = {
  PORT: process.env.PORT || "3001",
  DATABASE_URL: process.env.DATABASE_URL || "",
  GEMINI_API_KEY: process.env.GEMINI_API_KEY || "",
  NODE_ENV: process.env.NODE_ENV || "development",
  FRONTEND_URL: process.env.FRONTEND_URL || "http://localhost:5173",
};

if (!env.DATABASE_URL) {
  console.warn("⚠️  DATABASE_URL not set — DB operations will fail");
}
if (!env.GEMINI_API_KEY) {
  console.warn("⚠️  GEMINI_API_KEY not set — AI features will fail");
}
