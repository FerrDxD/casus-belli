/**
 * Migration: random PRO/KONTRA side for player 1
 *
 * Adds games.player1_position. Existing games default to 'pro', which matches
 * how every game created before the pre-match spin behaved.
 *
 * RUN COMMAND:
 * ```bash
 * cd backend
 * npx tsx drizzle/20261227_player1_position.ts
 * ```
 */

import { config } from "dotenv";
import { resolve } from "path";
config({ path: resolve(".env.local") });

import { neon } from "@neondatabase/serverless";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.error("❌ DATABASE_URL tidak ditemukan!");
  process.exit(1);
}

const sql = neon(connectionString);

async function runMigration() {
  console.log("🔄 Menjalankan migrasi sisi debat pemain...\n");

  try {
    console.log("1. Menambah kolom player1_position di games...");
    await sql`
      ALTER TABLE games
      ADD COLUMN IF NOT EXISTS player1_position TEXT NOT NULL DEFAULT 'pro'
    `;
    console.log("   ✅ Kolom player1_position siap\n");

    console.log("2. Memastikan constraint nilai pro/contra...");
    await sql`
      DO $$ BEGIN
        ALTER TABLE games ADD CONSTRAINT games_player1_position_check
          CHECK (player1_position IN ('pro', 'contra'));
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$
    `;
    console.log("   ✅ Constraint siap\n");

    console.log("✅ Migrasi selesai!");
  } catch (error) {
    console.error("❌ Error selama migrasi:", error);
    process.exit(1);
  }
}

runMigration();
