import type { JudgeResult } from "./ai.js";

export type UnitType = "infantry" | "cavalry" | "artillery";

export interface CombatResult {
  unitTriggered: UnitType;
  infantryPower: number;
  cavalryPower: number;
  artilleryPower: number;
  artilleryTriggered: boolean;
  totalDamage: number;
}

/**
 * Maps judge scores to unit powers and calculates total damage.
 * Formula from spec section 3, with added balance tuning.
 */
export function calculateCombat(
  scores: JudgeResult,
  artilleryCooldown: number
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

  // Clamp to reasonable range (1–80 per turn max)
  totalDamage = Math.max(1, Math.min(80, totalDamage));

  return {
    unitTriggered,
    infantryPower,
    cavalryPower,
    artilleryPower,
    artilleryTriggered,
    totalDamage,
  };
}
