/**
 * Migration: Add authentication tables for Guest → Login upgrade flow
 *
 * RUN COMMAND:
 * ```bash
 * cd backend
 * npx tsx drizzle/20241226_auth_tables.ts
 * ```
 *
 * atau gunakan SQL mentah di database Anda:
 */

import { config } from "dotenv";
import { resolve } from "path";
config({ path: resolve(".env.local") });

import { neon } from "@neondatabase/serverless";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.error("❌ DATABASE_URL tidak ditemukan!");
  console.error("   Set DATABASE_URL environment variable or run:");
  console.error(`   npx dotenv -e .env.local -- npx tsx drizzle/20241226_auth_tables.ts`);
  process.exit(1);
}

const sql = neon(connectionString);

async function runMigration() {
  console.log("🔄 Menjalankan migrasi tabel autentikasi...\n");
  
  try {
    // 1. Buat tabel users
    console.log("1. Membuat tabel users...");
    await sql`
      CREATE TABLE IF NOT EXISTS users (
        id UUID PRIMARY KEY,
        email TEXT NOT NULL UNIQUE,
        display_name TEXT NOT NULL,
        kingdom_name TEXT NOT NULL,
        kingdom_color TEXT NOT NULL,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      )
    `;
    console.log("   ✅ Tabel users berhasil dibuat\n");
    
    // 2. Buat tabel guest_sessions
    console.log("2. Membuat tabel guest_sessions...");
    await sql`
      CREATE TABLE IF NOT EXISTS guest_sessions (
        id UUID PRIMARY KEY,
        session_id TEXT NOT NULL UNIQUE,
        user_id UUID REFERENCES users(id),
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        last_activity TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      )
    `;
    console.log("   ✅ Tabel guest_sessions berhasil dibuat\n");
    
    // 3. Buat index untuk performa query
    console.log("3. Membuat index...");
    await sql`
      CREATE INDEX IF NOT EXISTS guest_sessions_user_id_idx ON guest_sessions(user_id)
    `;
    await sql`
      CREATE INDEX IF NOT EXISTS guest_sessions_session_id_idx ON guest_sessions(session_id)
    `;
    console.log("   ✅ Index berhasil dibuat\n");
    
    console.log("✅ Migrasi selesai! Tabel autentikasi siap digunakan.");
    console.log("\n📝 Langkah selanjutnya:");
    console.log("   1. Restart backend server");
    console.log("   2. Endpoint /api/auth/register sudah tersedia");
    console.log("   3. User bisa login/daftar melalui frontend");
    
  } catch (error) {
    console.error("❌ Error selama migrasi:", error);
    process.exit(1);
  }
}

runMigration();