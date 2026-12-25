import { test } from "node:test";
import assert from "node:assert/strict";
import { calculateCombat, shiftTerritory } from "./combat.js";
import type { JudgeResult } from "./ai.js";

function scores(overrides: Partial<JudgeResult> = {}): JudgeResult {
  return {
    logika: 10,
    faktual: 10,
    relevansi: 10,
    retorika: 10,
    explicitly_counters_previous: true,
    reasoning: "",
    flagged_fallacy: null,
    ...overrides,
  };
}

test("a top argument deals 100 / maxRounds damage", () => {
  for (const [maxRounds, expected] of [
    [4, 25],
    [10, 10],
    [20, 5],
  ]) {
    const combat = calculateCombat(scores(), 0, maxRounds);
    assert.equal(combat.totalDamage, expected, `maxRounds=${maxRounds}`);
  }
});

test("damage is never below 1 and never above 100", () => {
  const weak = scores({
    logika: 0,
    faktual: 0,
    relevansi: 0,
    retorika: 0,
    explicitly_counters_previous: false,
  });
  assert.equal(calculateCombat(weak, 0, 10).totalDamage, 1);
  assert.equal(calculateCombat(scores(), 0, 1).totalDamage, 100);
});

test("maxRounds below 1 is treated as 1", () => {
  assert.equal(calculateCombat(scores(), 0, 0).totalDamage, 100);
  assert.equal(calculateCombat(scores(), 0, -5).totalDamage, 100);
});

test("scores above 8 give the same base damage because the base is capped at 80", () => {
  const eight = calculateCombat(
    scores({ logika: 8, faktual: 8, relevansi: 8, retorika: 8 }),
    0,
    10
  );
  const eightHalf = calculateCombat(
    scores({ logika: 8.5, faktual: 8.5, relevansi: 8.5, retorika: 8.5 }),
    0,
    10
  );
  assert.equal(eight.totalDamage, eightHalf.totalDamage);
});

test("territory shifts by half of the damage", () => {
  assert.deepEqual(shiftTerritory(50, 50, 25), {
    newMyTerritory: 62.5,
    newEnemyTerritory: 37.5,
  });
});

test("territory stays inside 0–100", () => {
  assert.deepEqual(shiftTerritory(95, 5, 30), {
    newMyTerritory: 100,
    newEnemyTerritory: 0,
  });
});
