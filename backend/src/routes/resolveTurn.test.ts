import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveTurnResult } from "./resolveTurn.js";
import type { TurnContext } from "./resolveTurn.js";
import type { JudgeResult } from "../services/ai.js";

const GAME_ID = "11111111-1111-1111-1111-111111111111";
const PLAYER1_ID = "22222222-2222-2222-2222-222222222222";
const PLAYER2_ID = "33333333-3333-3333-3333-333333333333";

function judgeResult(overrides: Partial<JudgeResult> = {}): JudgeResult {
  return {
    logika: 9,
    faktual: 9,
    relevansi: 9,
    retorika: 9,
    explicitly_counters_previous: true,
    reasoning: "Baik.",
    flagged_fallacy: null,
    ...overrides,
  };
}

function context(overrides: Partial<TurnContext> = {}): TurnContext {
  return {
    game: {
      id: GAME_ID,
      topic: "Topik uji",
      mode: "pvai",
      status: "active",
      player1Id: PLAYER1_ID,
      player2Id: PLAYER2_ID,
      player1KingdomName: "Kerajaan Pemain",
      player2KingdomName: "Kerajaan AI",
      player1KingdomColor: "#e74c3c",
      player2KingdomColor: "#3498db",
      currentTurn: PLAYER1_ID,
      roundNumber: 1,
      maxRounds: 10,
      createdAt: new Date(),
    },
    myKingdom: {
      id: "k1",
      gameId: GAME_ID,
      playerId: PLAYER1_ID,
      hp: 100,
      territoryPercent: 50,
      artilleryCooldown: 0,
      unitsOnField: [],
    },
    enemyKingdom: {
      id: "k2",
      gameId: GAME_ID,
      playerId: PLAYER2_ID,
      hp: 100,
      territoryPercent: 50,
      artilleryCooldown: 0,
      unitsOnField: [],
    },
    enemyPlayerId: PLAYER2_ID,
    history: [],
    position: "pro",
    ...overrides,
  };
}

test("resolveTurn reduces enemy HP and shifts territory for a strong argument", async () => {
  const ctx = context();
  const result = resolveTurnResult({
    ctx,
    playerId: PLAYER1_ID,
    argument: "Argumen pemain dengan cukup kata-kata untuk lolos validasi.",
    judgeResult: judgeResult({ logika: 9, faktual: 8, relevansi: 9, retorika: 8 }),
  });

  assert.ok(result.newEnemyHp < 100, "enemy HP should drop");
  assert.ok(result.newMyTerritory > 50, "my territory should increase");
  assert.ok(result.newEnemyTerritory < 50, "enemy territory should decrease");
  assert.equal(result.newEnemyHp, 90);
  assert.equal(result.newMyTerritory, 55);
  assert.equal(result.newEnemyTerritory, 45);
  assert.equal(result.newRound, 1, "round stays 1 on player1 turn");
  assert.equal(result.gameStatus, "active");
  assert.equal(result.nextTurn, PLAYER2_ID);
  assert.equal(result.combat.artilleryTriggered, true);
  assert.equal(result.combat.unitTriggered, "artillery");
});

test("resolveTurn advances the round when player2 finishes its turn", async () => {
  const ctx = context({
    position: "contra",
    game: {
      id: GAME_ID,
      topic: "Topik uji",
      mode: "pvai",
      status: "active",
      player1Id: PLAYER1_ID,
      player2Id: PLAYER2_ID,
      player1KingdomName: "Kerajaan Pemain",
      player2KingdomName: "Kerajaan AI",
      player1KingdomColor: "#e74c3c",
      player2KingdomColor: "#3498db",
      currentTurn: PLAYER2_ID,
      roundNumber: 1,
      maxRounds: 10,
      createdAt: new Date(),
    },
    myKingdom: {
      id: "k2",
      gameId: GAME_ID,
      playerId: PLAYER2_ID,
      hp: 100,
      territoryPercent: 50,
      artilleryCooldown: 0,
      unitsOnField: [],
    },
    enemyKingdom: {
      id: "k1",
      gameId: GAME_ID,
      playerId: PLAYER1_ID,
      hp: 100,
      territoryPercent: 50,
      artilleryCooldown: 0,
      unitsOnField: [],
    },
    enemyPlayerId: PLAYER1_ID,
  });
  const result = resolveTurnResult({
    ctx,
    playerId: PLAYER2_ID,
    argument: "Argumen AI yang cukup panjang.",
    judgeResult: judgeResult(),
  });

  assert.equal(result.newRound, 2, "round advances after player2 turn");
  assert.equal(result.nextTurn, PLAYER1_ID);
  assert.equal(result.gameStatus, "active");
});

test("resolveTurn finishes the game when the round exceeds maxRounds", async () => {
  const ctx = context({
    position: "contra",
    game: {
      id: GAME_ID,
      topic: "Topik uji",
      mode: "pvai",
      status: "active",
      player1Id: PLAYER1_ID,
      player2Id: PLAYER2_ID,
      player1KingdomName: "Kerajaan Pemain",
      player2KingdomName: "Kerajaan AI",
      player1KingdomColor: "#e74c3c",
      player2KingdomColor: "#3498db",
      currentTurn: PLAYER2_ID,
      roundNumber: 10,
      maxRounds: 10,
      createdAt: new Date(),
    },
    myKingdom: {
      id: "k2",
      gameId: GAME_ID,
      playerId: PLAYER2_ID,
      hp: 100,
      territoryPercent: 50,
      artilleryCooldown: 0,
      unitsOnField: [],
    },
    enemyKingdom: {
      id: "k1",
      gameId: GAME_ID,
      playerId: PLAYER1_ID,
      hp: 100,
      territoryPercent: 50,
      artilleryCooldown: 0,
      unitsOnField: [],
    },
    enemyPlayerId: PLAYER1_ID,
  });
  const result = resolveTurnResult({
    ctx,
    playerId: PLAYER2_ID,
    argument: "Argumen terakhir.",
    judgeResult: judgeResult({ logika: 1, faktual: 1, relevansi: 1, retorika: 1 }),
  });

  assert.equal(result.gameStatus, "finished");
  assert.equal(result.newRound, 11);
  assert.ok(result.newEnemyHp < 100);
});

test("resolveTurn finishes the game when enemy HP reaches 0", async () => {
  const ctx = context({
    enemyKingdom: {
      id: "k2",
      gameId: GAME_ID,
      playerId: PLAYER2_ID,
      hp: 10,
      territoryPercent: 50,
      artilleryCooldown: 0,
      unitsOnField: [],
    },
  });
  const result = resolveTurnResult({
    ctx,
    playerId: PLAYER1_ID,
    argument: "Argumen yang membunuh.",
    judgeResult: judgeResult({ logika: 10, faktual: 10, relevansi: 10, retorika: 10 }),
  });

  assert.equal(result.newEnemyHp, 0);
  assert.equal(result.gameStatus, "finished");
});

test("resolveTurn applies artillery cooldown after triggering", async () => {
  const ctx = context({ myKingdom: { ...context().myKingdom, artilleryCooldown: 0 } });
  const result = resolveTurnResult({
    ctx,
    playerId: PLAYER1_ID,
    argument: "Argumen yang memicu artileri.",
    judgeResult: judgeResult({ faktual: 9 }),
  });

  assert.equal(result.combat.artilleryTriggered, true);
  assert.equal(result.combat.artilleryPower, 135);
  assert.equal(result.newArtilleryCooldown, 3);
  assert.equal(result.combat.unitTriggered, "artillery");
});
