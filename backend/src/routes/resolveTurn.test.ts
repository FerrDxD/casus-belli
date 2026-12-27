import { test } from "node:test";
import assert from "node:assert/strict";
import {
  positionForPlayer,
  resolveTurnResult,
  resolveRebuttalResult,
  validateRebuttalTarget,
} from "./resolveTurn.js";
import type { TurnContext } from "./resolveTurn.js";
import type { JudgeResult } from "../services/ai.js";
import type { KingdomRow } from "./resolveTurn.js";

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

function baseGame(overrides: Partial<TurnContext["game"]> = {}): TurnContext["game"] {
  return {
    id: GAME_ID,
    topic: "Topik uji",
    mode: "pvai",
    status: "active",
    player1Position: "pro",
    player1Id: PLAYER1_ID,
    player2Id: PLAYER2_ID,
    player1KingdomName: "Kerajaan Pemain",
    player2KingdomName: "Kerajaan AI",
    currentTurn: PLAYER1_ID,
    roundNumber: 1,
    maxRounds: 10,
    ...overrides,
  };
}

function baseKingdom(
  id: string,
  playerId: string,
  gameId: string,
  overrides: Partial<KingdomRow> = {}
): KingdomRow {
  return {
    id,
    gameId,
    playerId,
    hp: 100,
    territoryPercent: 50,
    artilleryCooldown: 0,
    unitsOnField: [],
    ...overrides,
  };
}

function context(overrides: Partial<TurnContext> = {}): TurnContext {
  if ("game" in overrides) {
    const game = (overrides as { game: TurnContext["game"] }).game;
    const { game: _g, ...rest } = overrides as Partial<TurnContext>;
    return {
      game,
      myKingdom: baseKingdom("k1", PLAYER1_ID, GAME_ID),
      enemyKingdom: baseKingdom("k2", PLAYER2_ID, GAME_ID),
      enemyPlayerId: PLAYER2_ID,
      history: [],
      position: "pro",
      ...rest,
    };
  }

  return {
    game: baseGame(),
    myKingdom: baseKingdom("k1", PLAYER1_ID, GAME_ID),
    enemyKingdom: baseKingdom("k2", PLAYER2_ID, GAME_ID),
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
  assert.equal(result.argumentRecord.unitTriggered, "artillery");
});

test("resolveTurn advances the round when player2 finishes its turn", async () => {
  const ctx = context({
    game: baseGame({ currentTurn: PLAYER2_ID }),
    position: "contra",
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

function player2Context(
  overrides: Partial<TurnContext> = {}
): TurnContext {
  return context({
    game: baseGame({ currentTurn: PLAYER2_ID }),
    position: "contra",
    myKingdom: baseKingdom("k2", PLAYER2_ID, GAME_ID),
    enemyKingdom: baseKingdom("k1", PLAYER1_ID, GAME_ID),
    enemyPlayerId: PLAYER1_ID,
    ...overrides,
  });
}

test("resolveTurn keeps the game active after player1 finishes the final round", async () => {
  const ctx = context({
    game: baseGame({ currentTurn: PLAYER1_ID, roundNumber: 10, maxRounds: 10 }),
  });
  const result = resolveTurnResult({
    ctx,
    playerId: PLAYER1_ID,
    argument: "Argumen pemain di ronde terakhir.",
    judgeResult: judgeResult({ logika: 1, faktual: 1, relevansi: 1, retorika: 1 }),
  });

  assert.equal(result.gameStatus, "active");
  assert.equal(result.newRound, 10);
  assert.equal(result.nextTurn, PLAYER2_ID);
});

test("resolveTurn finishes the game when player2 completes the final round", async () => {
  const ctx = player2Context({
    game: baseGame({ currentTurn: PLAYER2_ID, roundNumber: 10, maxRounds: 10 }),
  });
  const result = resolveTurnResult({
    ctx,
    playerId: PLAYER2_ID,
    argument: "Argumen terakhir.",
    judgeResult: judgeResult({ logika: 1, faktual: 1, relevansi: 1, retorika: 1 }),
  });

  assert.equal(result.gameStatus, "finished");
  assert.equal(result.newRound, 10, "final round number is preserved");
  assert.ok(result.newEnemyHp < 100);
});

test("resolveTurn uses the configured maxRounds (e.g. 4) instead of 10", async () => {
  const round3Player2 = player2Context({
    game: baseGame({ currentTurn: PLAYER2_ID, roundNumber: 3, maxRounds: 4 }),
  });
  const round3Result = resolveTurnResult({
    ctx: round3Player2,
    playerId: PLAYER2_ID,
    argument: "Argumen ronde ketiga.",
    judgeResult: judgeResult(),
  });
  assert.equal(round3Result.gameStatus, "active");
  assert.equal(round3Result.newRound, 4);
  assert.equal(round3Result.combat.totalDamage, 25);

  const round4Player1 = context({
    game: baseGame({ currentTurn: PLAYER1_ID, roundNumber: 4, maxRounds: 4 }),
  });
  const round4P1Result = resolveTurnResult({
    ctx: round4Player1,
    playerId: PLAYER1_ID,
    argument: "Argumen pembuka ronde keempat.",
    judgeResult: judgeResult(),
  });
  assert.equal(round4P1Result.gameStatus, "active");
  assert.equal(round4P1Result.newRound, 4);

  const round4Player2 = player2Context({
    game: baseGame({ currentTurn: PLAYER2_ID, roundNumber: 4, maxRounds: 4 }),
  });
  const round4P2Result = resolveTurnResult({
    ctx: round4Player2,
    playerId: PLAYER2_ID,
    argument: "Argumen penutup ronde keempat.",
    judgeResult: judgeResult(),
  });
  assert.equal(round4P2Result.gameStatus, "finished");
  assert.equal(round4P2Result.newRound, 4);
});

test("resolveTurn returns combat and judgeResult consistent with the HP change", async () => {
  const ctx = context({
    enemyKingdom: baseKingdom("k2", PLAYER2_ID, GAME_ID, { hp: 77 }),
  });
  const judge = judgeResult({ logika: 6, faktual: 5, relevansi: 7, retorika: 8, explicitly_counters_previous: false });
  const result = resolveTurnResult({
    ctx,
    playerId: PLAYER1_ID,
    argument: "Argumen dengan hasil penilaian tertentu.",
    judgeResult: judge,
  });

  assert.deepEqual(result.judgeResult, judge);
  assert.equal(result.combat.totalDamage, result.argumentRecord.damageDealt);
  assert.equal(result.combat.totalDamage, 9);
  assert.equal(result.newEnemyHp, 77 - result.combat.totalDamage);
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

  assert.equal(result.argumentRecord.unitTriggered, "artillery");
  assert.equal(result.newArtilleryCooldown, 3);
});

test("resolveTurn records the argument with content, scores, and unitTriggered", async () => {
  const ctx = context();
  const result = resolveTurnResult({
    ctx,
    playerId: PLAYER1_ID,
    argument: "Argumen pendek untuk uji catatan.",
    judgeResult: judgeResult({ logika: 7, faktual: 6, relevansi: 8, retorika: 9, explicitly_counters_previous: false, reasoning: "Cukup.", flagged_fallacy: null }),
  });

  const rec = result.argumentRecord;
  assert.equal(rec.gameId, GAME_ID);
  assert.equal(rec.playerId, PLAYER1_ID);
  assert.equal(rec.roundNumber, 1);
  assert.equal(rec.content, "Argumen pendek untuk uji catatan.");
  assert.equal(rec.scoreLogika, 7);
  assert.equal(rec.scoreFactual, 6);
  assert.equal(rec.scoreRelevansi, 8);
  assert.equal(rec.scoreRetorika, 9);
  assert.equal(rec.explicitlyCountersPrevious, false);
  assert.equal(rec.reasoning, "Cukup.");
  assert.equal(rec.flaggedFallacy, null);
  assert.equal(rec.unitTriggered, "cavalry");
  assert.equal(rec.damageDealt, 10);
});

test("positionForPlayer gives player1 pro and the opponent contra when the spin landed on pro", async () => {
  const game = baseGame({ player1Position: "pro" });

  assert.equal(positionForPlayer(game, PLAYER1_ID), "pro");
  assert.equal(positionForPlayer(game, PLAYER2_ID), "contra");
});

test("positionForPlayer gives player1 contra and the opponent pro when the spin landed on contra", async () => {
  const game = baseGame({ player1Position: "contra" });

  assert.equal(positionForPlayer(game, PLAYER1_ID), "contra");
  assert.equal(positionForPlayer(game, PLAYER2_ID), "pro");
});

const AI_ARG_ID = "44444444-4444-4444-4444-444444444444";

function rebuttalContext(
  overrides: Partial<TurnContext> = {}
): TurnContext {
  return context({
    argumentRows: [
      {
        id: AI_ARG_ID,
        playerId: PLAYER2_ID,
        content: "Argumen AI terakhir.",
        turnKind: "argument",
        rebuttalOfId: null,
      },
    ],
    ...overrides,
  });
}

test("rebuttal hit damages the enemy and keeps the main turn and round", async () => {
  const result = resolveRebuttalResult({
    ctx: rebuttalContext(),
    playerId: PLAYER1_ID,
    argument: "Sanggahan singkat yang tajam.",
    judgeResult: judgeResult({ logika: 8, faktual: 8, relevansi: 8, retorika: 8 }),
    targetArgumentId: AI_ARG_ID,
  });

  assert.equal(result.combat.unitTriggered, "cavalry");
  assert.equal(result.combat.outcome, "hit");
  assert.equal(result.newEnemyHp, 95);
  assert.equal(result.newMyHp, 100);
  assert.equal(result.nextTurn, PLAYER1_ID, "rebuttal must not consume the turn");
  assert.equal(result.newRound, 1, "rebuttal must not advance the round");
  assert.equal(result.gameStatus, "active");
  assert.equal(result.argumentRecord.turnKind, "rebuttal");
  assert.equal(result.argumentRecord.rebuttalOfId, AI_ARG_ID);
});

test("rebuttal boomerang hurts the rebutting player instead of the enemy", async () => {
  const result = resolveRebuttalResult({
    ctx: rebuttalContext(),
    playerId: PLAYER1_ID,
    argument: "Sanggahan yang meleset jauh.",
    judgeResult: judgeResult({ logika: 5, faktual: 5, relevansi: 5, retorika: 5 }),
    targetArgumentId: AI_ARG_ID,
  });

  assert.equal(result.combat.outcome, "boomerang");
  assert.equal(result.newEnemyHp, 100);
  assert.equal(result.newMyHp, 90);
  assert.equal(result.newMyTerritory, 45, "territory swings to the enemy");
  assert.equal(result.newEnemyTerritory, 55);
  assert.equal(result.argumentRecord.selfDamage, 10);
  assert.equal(result.argumentRecord.damageDealt, 0);
});

test("rebuttal boomerang can kill the rebutting player and finishes the game", async () => {
  const ctx = rebuttalContext({
    myKingdom: { ...context().myKingdom, hp: 10 },
  });
  const result = resolveRebuttalResult({
    ctx,
    playerId: PLAYER1_ID,
    argument: "Sanggahan nekat di ambang kalah.",
    judgeResult: judgeResult({ logika: 4, faktual: 4, relevansi: 4, retorika: 4 }),
    targetArgumentId: AI_ARG_ID,
  });

  assert.equal(result.newMyHp, 0);
  assert.equal(result.gameStatus, "finished");
});

test("validateRebuttalTarget accepts only the latest opponent argument, once", async () => {
  const rows = rebuttalContext().argumentRows!;
  assert.equal(validateRebuttalTarget(rows, PLAYER2_ID, AI_ARG_ID), null);
  assert.match(
    validateRebuttalTarget(rows, PLAYER2_ID, "tidak-ada") ?? "",
    /not found/
  );

  const already = [
    ...rows,
    {
      id: "55555555-5555-5555-5555-555555555555",
      playerId: PLAYER1_ID,
      content: "Sanggahan pertama.",
      turnKind: "rebuttal",
      rebuttalOfId: AI_ARG_ID,
    },
  ];
  assert.match(
    validateRebuttalTarget(already, PLAYER2_ID, AI_ARG_ID) ?? "",
    /already rebutted/
  );

  const ownArgument = [
    {
      id: "66666666-6666-6666-6666-666666666666",
      playerId: PLAYER1_ID,
      content: "Argumen pemain sendiri.",
      turnKind: "argument" as const,
      rebuttalOfId: null,
    },
  ];
  assert.match(
    validateRebuttalTarget(ownArgument, PLAYER2_ID, ownArgument[0].id) ?? "",
    /opponent argument/
  );
});

test("positionForPlayer falls back to player1 pro for legacy or unknown stored values", async () => {
  assert.equal(positionForPlayer(baseGame({ player1Position: "" }), PLAYER1_ID), "pro");
  assert.equal(positionForPlayer(baseGame({ player1Position: "" }), PLAYER2_ID), "contra");
});
