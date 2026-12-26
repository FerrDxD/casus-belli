/**
 * Migration: Add database constraints for games table
 * ================================================
 *
 * PURPOSE:
 * This migration adds CHECK constraints that enforce business rules
 * at the database level, not just in application code.
 *
 * RUN COMMAND:
 * ```bash
 * cd backend
 *
 * # Pastikan DATABASE_URL di-set (dari file .env.local)
 * export DATABASE_URL="your-neon-connection-string"
 *
 * # Atau gunakan npx dotenv-cli jika tersedia:
 * npx dotenv -e .env.local -- npx tsx drizzle/20241226_add_game_constraints.ts
 *
 * atau jalankan SQL mentah:
 * ```sql
 * ALTER TABLE games ADD CONSTRAINT games_maxRounds_check
 *   CHECK (max_rounds BETWEEN 4 AND 20);
 *
 * ALTER TABLE games ADD CONSTRAINT games_topic_length_check
 *   CHECK (length(topic) <= 500);
 * ```
 *
 * WHAT THIS FIXES:
 * - maxRounds must be between 4 and 20 (currently validated only in games.ts)
 * - topic has no length limit in the database (should be 500 chars max)
 */

import { neon } from "@neondatabase/serverless";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.error("❌ DATABASE_URL tidak ditemukan!");
  console.error("   Set DATABASE_URL environment variable or run:");
  console.error("   npx dotenv -e .env.local -- npx tsx drizzle/20241226_add_game_constraints.ts");
  console.error("\n   Atau jalankan SQL mentah di database Anda:");
  console.error(`
ALTER TABLE games ADD CONSTRAINT games_maxRounds_check
  CHECK (max_rounds BETWEEN 4 AND 20);

ALTER TABLE games ADD CONSTRAINT games_topic_length_check
  CHECK (length(topic) <= 500);
  `);
  process.exit(1);
}

const sql = neon(connectionString);

async function runMigration() {
  console.log("🔄 Menjalankan migrasi constraint database...\n");
  
  try {
    // 1. Tambahkan constraint untuk maxRounds (harus antara 4-20)
    console.log("1. Menambah constraint maxRounds (4-20)...");
    await sql`
      ALTER TABLE games 
      ADD CONSTRAINT games_maxRounds_check 
      CHECK (max_rounds BETWEEN 4 AND 20)
    `;
    console.log("   ✅ maxRounds constraint berhasil ditambahkan\n");
    
    // 2. Tambahkan constraint untuk topic length (maks 500 karakter)
    console.log("2. Menambah constraint topic length (500 chars max)...");
    await sql`
      ALTER TABLE games 
      ADD CONSTRAINT games_topic_length_check 
      CHECK (length(topic) <= 500)
    `;
    console.log("   ✅ topic length constraint berhasil ditambahkan\n");
    
    // 3. Verifikasi constraint yang ditambahkan
    console.log("3. Verifikasi constraint:");
    const constraints = await sql`
      SELECT conname, consrc 
      FROM pg_constraint 
      WHERE conrelid = 'games'::regclass 
      AND conname LIKE '%games_%_check'
    `;
    console.table(constraints);
    
    console.log("✅ Migrasi selesai! Semua constraint database berhasil ditambahkan.");
  } catch (error) {
    console.error("❌ Error selama migrasi:", error);
    process.exit(1);
  }
}

runMigration();