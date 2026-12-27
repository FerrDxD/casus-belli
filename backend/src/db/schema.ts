import {
  pgTable,
  uuid,
  text,
  integer,
  real,
  boolean,
  timestamp,
  pgEnum,
  jsonb,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";

// Enums
export const gameModeEnum = pgEnum("game_mode", ["pvp", "pvai"]);
export const gameStatusEnum = pgEnum("game_status", [
  "waiting",
  "active",
  "finished",
]);
export const unitTypeEnum = pgEnum("unit_type", [
  "infantry",
  "cavalry",
  "artillery",
]);

// Games table
// Note: maxRounds is validated at application level (games.ts:28-32) for 4-20 range.
// For production, consider adding database CHECK constraints via migration:
//   ALTER TABLE games ADD CONSTRAINT games_maxRounds_check
//     CHECK (max_rounds BETWEEN 4 AND 20);
//   ALTER TABLE games ADD CONSTRAINT games_topic_length_check
//     CHECK (length(topic) <= 500);
//
// Migration file: backend/drizzle/20241226_add_game_constraints.ts
export const games = pgTable("games", {
  id: uuid("id").primaryKey().defaultRandom(),
  topic: text("topic").notNull(),
  mode: gameModeEnum("mode").notNull().default("pvai"),
  status: gameStatusEnum("status").notNull().default("waiting"),
  // Debate side player 1 argues for, rolled on the server at creation time.
  // Existing games default to "pro" (the pre-spin behaviour).
  player1Position: text("player1_position").notNull().default("pro"),
  player1Id: uuid("player1_id").notNull(),
  player2Id: uuid("player2_id"), // null for vs AI
  player1KingdomName: text("player1_kingdom_name").notNull(),
  player2KingdomName: text("player2_kingdom_name").notNull(),
  player1KingdomColor: text("player1_kingdom_color").notNull().default("#e74c3c"),
  player2KingdomColor: text("player2_kingdom_color").notNull().default("#3498db"),
  currentTurn: uuid("current_turn").notNull(),
  roundNumber: integer("round_number").notNull().default(1),
  maxRounds: integer("max_rounds").notNull().default(10),
  // Ownership: set when the game was created by a logged-in user or a guest.
  ownerUserId: uuid("owner_user_id"),
  guestSessionId: text("guest_session_id"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Kingdom state table (1 row per player per game)
export const kingdomState = pgTable(
  "kingdom_state",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    gameId: uuid("game_id")
      .notNull()
      .references(() => games.id),
    playerId: uuid("player_id").notNull(),
    hp: integer("hp").notNull().default(100),
    territoryPercent: real("territory_percent").notNull().default(50),
    artilleryCooldown: integer("artillery_cooldown").notNull().default(0),
    unitsOnField: jsonb("units_on_field").notNull().default([]),
  },
  (table: any) => [
    index("kingdom_state_game_id_idx").on(table.gameId),
    uniqueIndex("kingdom_state_game_player_uidx").on(
      table.gameId,
      table.playerId
    ),
  ]
);

// Arguments history table
export const argumentsTable = pgTable(
  "arguments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    gameId: uuid("game_id")
      .notNull()
      .references(() => games.id),
    playerId: uuid("player_id").notNull(),
    roundNumber: integer("round_number").notNull(),
    content: text("content").notNull(),
    scoreLogika: real("score_logika").notNull(),
    // The live table was created with "score_faktual"; keep Drizzle aligned.
    scoreFactual: real("score_faktual").notNull(),
    scoreRelevansi: real("score_relevansi").notNull(),
    scoreRetorika: real("score_retorika").notNull(),
    explicitlyCountersPrevious: boolean("explicitly_counters_previous")
      .notNull()
      .default(false),
    reasoning: text("reasoning").notNull(),
    flaggedFallacy: text("flagged_fallacy"),
    unitTriggered: unitTypeEnum("unit_triggered").notNull(),
    damageDealt: integer("damage_dealt").notNull(),
    // Rebuttal rows: 'rebuttal' turns target one opponent argument and may
    // boomerang (selfDamage > 0, damageDealt = 0).
    turnKind: text("turn_kind").notNull().default("argument"),
    rebuttalOfId: uuid("rebuttal_of_id"),
    selfDamage: integer("self_damage").notNull().default(0),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table: any) => [
    index("arguments_game_created_at_idx").on(table.gameId, table.createdAt),
  ]
);

export type Game = typeof games.$inferSelect;
export type KingdomState = typeof kingdomState.$inferSelect;
export type Argument = typeof argumentsTable.$inferSelect;

// Users table - untuk akun yang sudah terdaftar
export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  displayName: text("display_name").notNull(),
  kingdomName: text("kingdom_name").notNull(),
  kingdomColor: text("kingdom_color").notNull().default("#e74c3c"),
  // Nullable for legacy rows created before password auth existed.
  passwordHash: text("password_hash"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Guest sessions - untuk progres tanpa login
// Dihubungkan ke user_id setelah login (upgrade flow)
export const guestSessions = pgTable("guest_sessions", {
  id: uuid("id").primaryKey().defaultRandom(),
  sessionId: text("session_id").notNull().unique(), // cookie/session ID
  userId: uuid("user_id").references(() => users.id), // NULL untuk guest, diisi setelah upgrade
  createdAt: timestamp("created_at").notNull().defaultNow(),
  lastActivity: timestamp("last_activity").notNull().defaultNow(),
});
