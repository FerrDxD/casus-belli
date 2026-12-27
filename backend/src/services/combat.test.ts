import { test } from "node:test";
import assert from "node:assert/strict";
import {
  calculateCombat,
  calculateRebuttalCombat,
  shiftTerritory,
  REBUTTAL_BOOMERANG_SELF_DAMAGE,
} from "./combat.js";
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

test("rebuttal jackpot (mean > 9) deals double the capped cavalry damage", () => {
  // maxRounds 10 -> top turn damage 10, rebuttal cap 5, jackpot 10.
  const r = calculateRebuttalCombat(scores(), 10);
  assert.equal(r.finalScore, 10);
  assert.equal(r.outcome, "jackpot");
  assert.equal(r.unitTriggered, "cavalry");
  assert.equal(r.damageToEnemy, 10);
  assert.equal(r.selfDamage, 0);
});

test("rebuttal in the 7–9 band hits for the capped cavalry damage", () => {
  const r = calculateRebuttalCombat(
    scores({ logika: 8, faktual: 8, relevansi: 8, retorika: 8 }),
    10
  );
  assert.equal(r.finalScore, 8);
  assert.equal(r.outcome, "hit");
  assert.equal(r.damageToEnemy, 5);
  assert.equal(r.selfDamage, 0);
});

test("rebuttal below 7 boomerangs for flat self-damage and no enemy damage", () => {
  const r = calculateRebuttalCombat(
    scores({ logika: 6, faktual: 6, relevansi: 6, retorika: 6 }),
    10
  );
  assert.equal(r.finalScore, 6);
  assert.equal(r.outcome, "boomerang");
  assert.equal(r.damageToEnemy, 0);
  assert.equal(r.selfDamage, REBUTTAL_BOOMERANG_SELF_DAMAGE);
});

test("rebuttal finalScore of exactly 9 is a hit, not a jackpot", () => {
  const r = calculateRebuttalCombat(
    scores({ logika: 9, faktual: 9, relevansi: 9, retorika: 9 }),
    10
  );
  assert.equal(r.outcome, "hit");
});

test("territory stays inside 0–100", () => {
  assert.deepEqual(shiftTerritory(95, 5, 30), {
    newMyTerritory: 100,
    newEnemyTerritory: 0,
  });
});
