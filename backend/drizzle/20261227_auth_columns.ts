/**
 * Migration: password auth + game ownership columns
 *
 * RUN COMMAND:
 * ```bash
 * cd backend
 * npx tsx drizzle/20261227_auth_columns.ts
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
  console.log("🔄 Menjalankan migrasi kolom autentikasi...\n");

  try {
    console.log("1. Menambah kolom password_hash di users...");
    await sql`
      ALTER TABLE users
      ADD COLUMN IF NOT EXISTS password_hash TEXT
    `;
    console.log("   ✅ password_hash siap\n");

    console.log("2. Menambah kolom kepemilikan di games...");
    await sql`
      ALTER TABLE games
      ADD COLUMN IF NOT EXISTS owner_user_id UUID
    `;
    await sql`
      ALTER TABLE games
      ADD COLUMN IF NOT EXISTS guest_session_id TEXT
    `;
    console.log("   ✅ Kolom kepemilikan siap\n");

    console.log("3. Membuat index...");
    await sql`
      CREATE INDEX IF NOT EXISTS games_owner_user_id_idx ON games(owner_user_id)
    `;
    await sql`
      CREATE INDEX IF NOT EXISTS games_guest_session_id_idx ON games(guest_session_id)
    `;
    console.log("   ✅ Index berhasil dibuat\n");

    // Tabel users/guest_sessions dari migrasi 20241226 dibuat tanpa DEFAULT
    // pada kolom id, padahal Drizzle mengandalkan gen_random_uuid(). Tanpa
    // default ini INSERT gagal dengan "null value in column id".
    console.log("4. Memastikan default gen_random_uuid() pada kolom id...");
    await sql`
      ALTER TABLE users
      ALTER COLUMN id SET DEFAULT gen_random_uuid()
    `;
    await sql`
      ALTER TABLE guest_sessions
      ALTER COLUMN id SET DEFAULT gen_random_uuid()
    `;
    await sql`
      ALTER TABLE users
      ALTER COLUMN kingdom_color SET DEFAULT '#e74c3c'
    `;
    console.log("   ✅ Default kolom siap\n");

    console.log("✅ Migrasi selesai!");
  } catch (error) {
    console.error("❌ Error selama migrasi:", error);
    process.exit(1);
  }
}

runMigration();
