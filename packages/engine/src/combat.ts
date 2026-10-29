import { hexDistance, type Hex } from "./hex";
import { getTile } from "./map";
import { unitsAt, type GameRules, type GameState } from "./state";
import { getUnitType, type Experience, type Unit } from "./units";

/**
 * Melee combat (design doc 6). Every number that influences a fight is
 * returned as an explicit factor so the UI can show exactly what the engine
 * uses; previewAttack and the attack action share these functions.
 */

export type CombatRules = {
  readonly damageScale: number;
  readonly minStrengthFactor: number;
  readonly experienceBonusPercent: Readonly<Record<Experience, number>>;
  readonly damageVariance: readonly { readonly delta: number; readonly chancePercent: number }[];
  /** Units that have spent more than this fraction of their movement points cannot attack. */
  readonly attackMaxMoveFraction: number;
};

export type FactorKind = "strength" | "experience" | "terrain";
export type Factor = { readonly kind: FactorKind; readonly multiplier: number };

/** Base value, the multipliers applied to it, and the result. */
export type CombatValue = { readonly base: number; readonly factors: readonly Factor[]; readonly total: number };

export type DamageOutcome = { readonly damage: number; readonly chancePercent: number };

export type DamageRange = {
  /** round(damageScale * attack / (attack + defense)), before variance. */
  readonly base: number;
  /** Possible results after variance and clamping to [0, target HP]. */
  readonly outcomes: readonly DamageOutcome[];
  readonly min: number;
  readonly max: number;
};

export type AttackPreview = {
  readonly attackerId: string;
  readonly targetId: string;
  readonly attack: CombatValue;
  readonly defense: CombatValue;
  readonly damage: DamageRange;
  /** Chance that the target is destroyed by this attack. */
  readonly destroyChancePercent: number;
  /** Counterattack damage to the attacker over all outcomes where the target survives; null if none. */
  readonly counter: { readonly min: number; readonly max: number } | null;
  /** Why there is no counterattack, if there is none. */
  readonly noCounterReason: "already-countered" | "target-destroyed" | null;
};

export type AttackRejection =
  | { readonly ok: false; readonly reason: "unknown-unit" | "not-enemy" | "not-adjacent" | "cannot-attack" }
  | { readonly ok: false; readonly reason: "not-enough-moves"; readonly needed: number; readonly movesLeft: number };

function factor(kind: FactorKind, multiplier: number): Factor {
  return { kind, multiplier };
}

function combine(base: number, factors: Factor[]): CombatValue {
  return { base, factors, total: factors.reduce((v, f) => v * f.multiplier, base) };
}

function strengthFactor(rules: GameRules, unit: Unit, hp = unit.currentHp): number {
  const maxHp = getUnitType(rules.units, unit.typeId).maxHp;
  return Math.max(rules.combat.minStrengthFactor, hp / maxHp);
}

function experienceFactor(rules: GameRules, unit: Unit): number {
  return 1 + rules.combat.experienceBonusPercent[unit.experience] / 100;
}

/** Effective attack; `hp` overrides current HP (used for counterattacks after damage). */
export function effectiveAttack(rules: GameRules, unit: Unit, hp = unit.currentHp): CombatValue {
  return combine(getUnitType(rules.units, unit.typeId).attack, [
    factor("strength", strengthFactor(rules, unit, hp)),
    factor("experience", experienceFactor(rules, unit)),
  ]);
}

export function effectiveDefense(state: GameState, rules: GameRules, unit: Unit, hp = unit.currentHp): CombatValue {
  const tile = getTile(state.map, unit.hex);
  const terrain = rules.terrain.terrains.find((t) => t.id === tile?.terrainId);
  return combine(getUnitType(rules.units, unit.typeId).defense, [
    factor("strength", strengthFactor(rules, unit, hp)),
    factor("terrain", 1 + (terrain?.defenseBonusPercent ?? 0) / 100),
    factor("experience", experienceFactor(rules, unit)),
  ]);
}

export function damageRange(rules: GameRules, attack: number, defense: number, targetHp: number): DamageRange {
  const base = attack + defense > 0 ? Math.round((rules.combat.damageScale * attack) / (attack + defense)) : 0;
  const outcomes = rules.combat.damageVariance.map((v) => ({
    damage: Math.min(targetHp, Math.max(0, base + v.delta)),
    chancePercent: v.chancePercent,
  }));
  const damages = outcomes.map((o) => o.damage);
  return { base, outcomes, min: Math.min(...damages), max: Math.max(...damages) };
}

/** Picks the outcome for a random value in [0, 1) by cumulative chance. */
export function pickOutcome(range: DamageRange, random: number): number {
  let threshold = 0;
  for (const outcome of range.outcomes) {
    threshold += outcome.chancePercent / 100;
    if (random < threshold) return outcome.damage;
  }
  return range.outcomes[range.outcomes.length - 1]!.damage;
}

/** Movement points a unit must still have to attack this turn. */
export function movesNeededToAttack(rules: GameRules, unit: Unit): number {
  const max = getUnitType(rules.units, unit.typeId).movementPoints;
  return Math.max(1, max - Math.floor(max * rules.combat.attackMaxMoveFraction));
}

/** Checks whether `attacker` may attack `target` (ignores whose turn it is). */
export function checkAttack(state: GameState, rules: GameRules, attackerId: string, targetId: string): AttackRejection | null {
  const attacker = state.units[attackerId];
  const target = state.units[targetId];
  if (!attacker || !target) return { ok: false, reason: "unknown-unit" };
  if (attacker.ownerId === target.ownerId) return { ok: false, reason: "not-enemy" };
  if (hexDistance(attacker.hex, target.hex) !== 1) return { ok: false, reason: "not-adjacent" };
  if (getUnitType(rules.units, attacker.typeId).attack <= 0) return { ok: false, reason: "cannot-attack" };
  const needed = movesNeededToAttack(rules, attacker);
  if (attacker.movesLeft < needed) {
    return { ok: false, reason: "not-enough-moves", needed, movesLeft: attacker.movesLeft };
  }
  return null;
}

export function previewAttack(
  state: GameState,
  rules: GameRules,
  attackerId: string,
  targetId: string,
): AttackPreview | AttackRejection {
  const rejection = checkAttack(state, rules, attackerId, targetId);
  if (rejection) return rejection;
  const attacker = state.units[attackerId]!;
  const target = state.units[targetId]!;

  const attack = effectiveAttack(rules, attacker);
  const defense = effectiveDefense(state, rules, target);
  const damage = damageRange(rules, attack.total, defense.total, target.currentHp);
  const destroyChancePercent = damage.outcomes
    .filter((o) => o.damage >= target.currentHp)
    .reduce((sum, o) => sum + o.chancePercent, 0);

  let counter: AttackPreview["counter"] = null;
  let noCounterReason: AttackPreview["noCounterReason"] = null;
  if (target.hasCountered) {
    noCounterReason = "already-countered";
  } else {
    const counterRanges = damage.outcomes
      .filter((o) => o.damage < target.currentHp)
      .map((o) => counterDamage(state, rules, attacker, target, target.currentHp - o.damage));
    if (counterRanges.length === 0) {
      noCounterReason = "target-destroyed";
    } else {
      counter = { min: Math.min(...counterRanges.map((r) => r.min)), max: Math.max(...counterRanges.map((r) => r.max)) };
    }
  }

  return { attackerId, targetId, attack, defense, damage, destroyChancePercent, counter, noCounterReason };
}

/** Damage range of the target striking back at the attacker with `targetHp` left. */
export function counterDamage(state: GameState, rules: GameRules, attacker: Unit, target: Unit, targetHp: number): DamageRange {
  const attack = effectiveAttack(rules, target, targetHp);
  const defense = effectiveDefense(state, rules, attacker);
  return damageRange(rules, attack.total, defense.total, attacker.currentHp);
}

/** Enemy unit on `h` that is easiest to hit (lowest effective defense; ties by creation order). */
export function autoTarget(state: GameState, rules: GameRules, attackerId: string, h: Hex): Unit | null {
  const attacker = state.units[attackerId];
  if (!attacker) return null;
  let best: { unit: Unit; defense: number } | null = null;
  for (const unit of unitsAt(state, h)) {
    if (unit.ownerId === attacker.ownerId) continue;
    const defense = effectiveDefense(state, rules, unit).total;
    if (!best || defense < best.defense) best = { unit, defense };
  }
  return best?.unit ?? null;
}
