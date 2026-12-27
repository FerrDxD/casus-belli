/**
 * Migration: rebuttal columns on arguments
 *
 * RUN COMMAND:
 * ```bash
 * cd backend
 * npx tsx drizzle/20261227_rebuttal_columns.ts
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
  console.log("🔄 Menjalankan migrasi kolom sanggahan...\n");

  try {
    await sql`
      ALTER TABLE arguments
      ADD COLUMN IF NOT EXISTS turn_kind TEXT NOT NULL DEFAULT 'argument'
    `;
    console.log("   ✅ turn_kind siap\n");

    await sql`
      ALTER TABLE arguments
      ADD COLUMN IF NOT EXISTS rebuttal_of_id UUID
    `;
    console.log("   ✅ rebuttal_of_id siap\n");

    await sql`
      ALTER TABLE arguments
      ADD COLUMN IF NOT EXISTS self_damage INTEGER NOT NULL DEFAULT 0
    `;
    console.log("   ✅ self_damage siap\n");

    console.log("✅ Migrasi selesai!");
  } catch (error) {
    console.error("❌ Error selama migrasi:", error);
    process.exit(1);
  }
}

runMigration();
