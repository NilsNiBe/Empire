import { getUnitType, type CombatEvent, type FactorKind, type GameRules, type GameState } from "@empire/engine";

export const FACTOR_LABELS: Readonly<Record<FactorKind, string>> = {
  strength: "Strength (HP)",
  experience: "Experience",
  terrain: "Terrain",
  fortification: "Fortification",
  position: "Holding position",
  supply: "Supply",
  targetClass: "Target class",
};

export function formatMultiplier(multiplier: number): string {
  return `×${multiplier.toFixed(2)}`;
}

export function formatRange(min: number, max: number): string {
  return min === max ? `${min}` : `${min}–${max}`;
}

/** One-line summary of a combat event; `before` is the state the attack was made in. */
export function describeCombat(event: CombatEvent, before: GameState, rules: GameRules): string {
  const name = (unitId: string) => {
    const unit = before.units[unitId];
    return unit ? getUnitType(rules.units, unit.typeId).name : unitId;
  };
  const verb = event.kind === "ranged" ? "shelled" : "attacked";
  const parts = [`${name(event.attackerId)} ${verb} ${name(event.targetId)} for ${event.damageDealt} damage`];
  if (event.targetDestroyed) parts.push("target destroyed");
  if (event.damageTaken === null) parts.push("no counterattack");
  else parts.push(`took ${event.damageTaken} in return`);
  if (event.attackerDestroyed) parts.push("attacker destroyed");
  return `${parts.join(", ")}.`;
}
