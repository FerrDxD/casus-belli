import type { JudgeResult } from "./ai.js";

export type UnitType = "infantry" | "cavalry" | "artillery";

export interface CombatResult {
  unitTriggered: UnitType;
  infantryPower: number;
  cavalryPower: number;
  artilleryPower: number;
  artilleryTriggered: boolean;
  totalDamage: number;
  /** Self-inflicted damage (rebuttal boomerang). 0 for normal turns. */
  selfDamage: number;
}

export type RebuttalOutcome = "jackpot" | "hit" | "boomerang";

export interface RebuttalCombatResult extends CombatResult {
  outcome: RebuttalOutcome;
  /** Mean of the four judge axes, 0–10. */
  finalScore: number;
  damageToEnemy: number;
}

/**
 * Maps judge scores to unit powers and calculates total damage.
 * Formula from spec section 3, with added balance tuning.
 */
export function calculateCombat(
  scores: JudgeResult,
  artilleryCooldown: number,
  maxRounds: number
): CombatResult {
  // Infantry: average of logic + relevance, scaled 0-100
  const infantryPower = ((scores.logika + scores.relevansi) / 2) * 10;

  // Cavalry: rhetoric * 10, with 1.5x multiplier if explicitly counters
  const cavalryPower =
    scores.retorika * 10 * (scores.explicitly_counters_previous ? 1.5 : 1.0);

  // Artillery: only triggers if faktual >= 8 AND no cooldown
  const artilleryTriggered = scores.faktual >= 8 && artilleryCooldown === 0;
  const artilleryPower = artilleryTriggered ? scores.faktual * 15 : 0;

  // Determine primary unit (highest contributing unit)
  let unitTriggered: UnitType;
  if (artilleryTriggered && artilleryPower > infantryPower) {
    unitTriggered = "artillery";
  } else if (cavalryPower > infantryPower) {
    unitTriggered = "cavalry";
  } else {
    unitTriggered = "infantry";
  }

  // Weighted damage: infantry 40%, cavalry 40%, artillery 20% (if triggered)
  let totalDamage: number;
  if (artilleryTriggered) {
    totalDamage = Math.round(
      infantryPower * 0.3 + cavalryPower * 0.3 + artilleryPower * 0.4
    );
  } else {
    totalDamage = Math.round(infantryPower * 0.5 + cavalryPower * 0.5);
  }

  // Clamp the base damage to 1–80, then scale it by campaign length:
  // a top argument (base 80) deals 100 / maxRounds per turn.
  const MAX_BASE_DAMAGE = 80;
  totalDamage = Math.max(1, Math.min(MAX_BASE_DAMAGE, totalDamage));
  const scaledDamage = Math.round(
    (totalDamage * 100) / MAX_BASE_DAMAGE / Math.max(1, maxRounds)
  );

  return {
    unitTriggered,
    infantryPower,
    cavalryPower,
    artilleryPower,
    artilleryTriggered,
    totalDamage: Math.max(1, scaledDamage),
    selfDamage: 0,
  };
}

/** Flat HP the rebutting player loses on a boomerang (max HP is 100). */
export const REBUTTAL_BOOMERANG_SELF_DAMAGE = 10;

/**
 * Cavalry rebuttal outcome from the judge's mean score across the four axes:
 * - finalScore > 9: jackpot — double cavalry damage
 * - 7 ≤ finalScore ≤ 9: hit — normal cavalry damage
 * - finalScore < 7: boomerang — no damage to the enemy, the rebutting player
 *   takes REBUTTAL_BOOMERANG_SELF_DAMAGE (which can be lethal).
 *
 * Rebuttal base damage is capped at half of a full-turn top hit
 * (100 / maxRounds), so even a jackpot can never exceed one normal turn.
 */
export function calculateRebuttalCombat(
  scores: JudgeResult,
  maxRounds: number
): RebuttalCombatResult {
  const infantryPower = ((scores.logika + scores.relevansi) / 2) * 10;
  const cavalryPower =
    scores.retorika * 10 * (scores.explicitly_counters_previous ? 1.5 : 1.0);
  const finalScore =
    (scores.logika + scores.faktual + scores.relevansi + scores.retorika) / 4;

  const rounds = Math.max(1, maxRounds);
  const topTurnDamage = 100 / rounds;
  const maxRebuttalDamage = Math.max(1, Math.round(topTurnDamage * 0.5));
  const baseDamage = Math.max(
    1,
    Math.min(
      maxRebuttalDamage,
      Math.round((Math.min(80, cavalryPower) / 80) * topTurnDamage)
    )
  );

  let outcome: RebuttalOutcome;
  let damageToEnemy: number;
  let selfDamage: number;
  if (finalScore > 9) {
    outcome = "jackpot";
    damageToEnemy = baseDamage * 2;
    selfDamage = 0;
  } else if (finalScore >= 7) {
    outcome = "hit";
    damageToEnemy = baseDamage;
    selfDamage = 0;
  } else {
    outcome = "boomerang";
    damageToEnemy = 0;
    selfDamage = REBUTTAL_BOOMERANG_SELF_DAMAGE;
  }

  return {
    unitTriggered: "cavalry",
    infantryPower,
    cavalryPower,
    artilleryPower: 0,
    artilleryTriggered: false,
    totalDamage: damageToEnemy,
    selfDamage,
    outcome,
    finalScore,
    damageToEnemy,
  };
}

// Each damage point moves territory by 0.5 percentage points, clamped to 0–100.
export function shiftTerritory(
  myTerritoryPercent: number,
  enemyTerritoryPercent: number,
  totalDamage: number
): { newMyTerritory: number; newEnemyTerritory: number } {
  const territoryShift = totalDamage / 2;
  return {
    newMyTerritory: Math.min(100, myTerritoryPercent + territoryShift),
    newEnemyTerritory: Math.max(0, enemyTerritoryPercent - territoryShift),
  };
}
