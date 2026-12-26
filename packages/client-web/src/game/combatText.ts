import { getUnitType, type CombatEvent, type GameRules, type GameState, type Unit } from "@empire/engine";

export function formatRange(min: number, max: number): string {
  return min === max ? `${min}` : `${min}–${max}`;
}

/** Unit with its owner, e.g. "Red Tank": in a fight both sides often have the same type. */
export function unitLabel(state: GameState, rules: GameRules, unit: Unit): string {
  const owner = state.players.find((p) => p.id === unit.ownerId)?.name;
  return `${owner ? `${owner} ` : ""}${getUnitType(rules.units, unit.typeId).name}`;
}

/** One-line summary of a combat event; `before` is the state the attack was made in. */
export function describeCombat(event: CombatEvent, before: GameState, rules: GameRules): string {
  const name = (unitId: string) => {
    const unit = before.units[unitId];
    return unit ? unitLabel(before, rules, unit) : unitId;
  };
  const verb = event.kind === "ranged" ? "shelled" : "attacked";
  const parts = [`${name(event.attackerId)} ${verb} ${name(event.targetId)} for ${event.damageDealt} damage`];
  if (event.targetDestroyed) parts.push("target destroyed");
  if (event.damageTaken === null) parts.push("no counterattack");
  else parts.push(`took ${event.damageTaken} in return`);
  if (event.attackerDestroyed) parts.push("attacker destroyed");
  return `${parts.join(", ")}.`;
}
