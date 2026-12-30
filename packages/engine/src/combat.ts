import { buildingBonus } from "./buildings";
import { domainOf, isEmbarked, isWater, unitDomain } from "./domain";
import { hexDistance, hexEquals, type Hex } from "./hex";
import { atWar } from "./diplomacy";
import type { ExperienceRules } from "./experience";
import { fortificationPercent, type FortificationRules } from "./fortification";
import { getTile } from "./map";
import { canSee, lineOfSightBlocker } from "./vision";
import { unitsAt, type GameRules, type GameState } from "./state";
import { isCargo } from "./transport";
import { getUnitType, type Experience, type Unit } from "./units";

/**
 * Melee combat (design doc 6) and ranged fire (design doc 7). Every number
 * that influences a fight is returned as an explicit factor so the UI can show
 * exactly what the engine uses; previews and actions share these functions.
 */

/** Melee: adjacent attack with the attack value. Ranged: bombardment with rangedAttack over distance. */
export type StrikeKind = "melee" | "ranged";

export type CombatRules = FortificationRules & {
  readonly damageScale: number;
  readonly minStrengthFactor: number;
  readonly experienceBonusPercent: Readonly<Record<Experience, number>>;
  readonly experience: ExperienceRules;
  readonly damageVariance: readonly { readonly delta: number; readonly chancePercent: number }[];
  /** Movement points a unit must have left to attack; attacking ends its turn. */
  readonly minMovesToAttack: number;
  /** Change of defense in percent of a land unit on the water. */
  readonly embarkedDefensePercent: number;
  /** Attack modifier by attacker class, then target class; missing pairs are 100 %. */
  readonly classModifiersPercent: Readonly<Record<string, Readonly<Record<string, number>>>>;
};

export type FactorKind = "strength" | "experience" | "terrain" | "fortification" | "walls" | "embarked" | "position" | "supply" | "targetClass";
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
  readonly kind: StrikeKind;
  readonly attackerId: string;
  readonly targetId: string;
  readonly attack: CombatValue;
  readonly defense: CombatValue;
  readonly damage: DamageRange;
  /** Chance that the target is destroyed by this attack. */
  readonly destroyChancePercent: number;
  /**
   * Counterattack damage to the attacker over all outcomes where the target
   * survives; null if the target is destroyed in every outcome or cannot reach the attacker.
   */
  readonly counter: { readonly min: number; readonly max: number } | null;
  /** Enemy fighter that answers an air raid instead of the target. */
  readonly interceptorId?: string;
};

export type BombardRejection =
  | { readonly ok: false; readonly reason: "unknown-unit" | "not-enemy" | "cannot-bombard" | "at-peace" | "at-sea" | "target-aboard" }
  | { readonly ok: false; readonly reason: "out-of-range"; readonly distance: number; readonly range: number }
  | { readonly ok: false; readonly reason: "moved-this-turn" | "not-visible" }
  | { readonly ok: false; readonly reason: "no-line-of-sight"; readonly blockedAt: Hex };

export type AttackRejection =
  | { readonly ok: false; readonly reason: "unknown-unit" | "not-enemy" | "not-adjacent" | "cannot-attack" | "at-peace" | "at-sea" | "target-aboard" | "target-at-sea" | "target-on-land" }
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

/** Attack multiplier of `attacker` against `target` from their target classes. */
export function classModifier(rules: GameRules, attacker: Unit, target: Unit): number {
  const from = getUnitType(rules.units, attacker.typeId).targetClass;
  const to = getUnitType(rules.units, target.typeId).targetClass;
  return (rules.combat.classModifiersPercent[from]?.[to] ?? 100) / 100;
}

/**
 * Effective attack of `unit` against `target`; `hp` overrides current HP (used for
 * counterattacks after damage).
 */
export function effectiveAttack(
  rules: GameRules,
  unit: Unit,
  target: Unit,
  hp = unit.currentHp,
  kind: StrikeKind = "melee",
): CombatValue {
  const type = getUnitType(rules.units, unit.typeId);
  return combine(kind === "ranged" ? (type.rangedAttack ?? 0) : type.attack, [
    factor("strength", strengthFactor(rules, unit, hp)),
    factor("experience", experienceFactor(rules, unit)),
    factor("supply", rules.supply.effects[unit.supply].attackPercent / 100),
    factor("targetClass", classModifier(rules, unit, target)),
  ]);
}

/** Defense in percent that the buildings of a city give the owner's units inside. */
export function wallsPercent(state: GameState, rules: GameRules, unit: Unit): number {
  const city = Object.values(state.cities).find((c) => c.ownerId === unit.ownerId && hexEquals(c.hex, unit.hex));
  return city ? buildingBonus(rules, city, "defense") : 0;
}

export function effectiveDefense(state: GameState, rules: GameRules, unit: Unit, hp = unit.currentHp, airborne = false): CombatValue {
  // In the air only the aircraft itself counts, not the city it started from.
  if (airborne) {
    return combine(getUnitType(rules.units, unit.typeId).defense, [
      factor("strength", strengthFactor(rules, unit, hp)),
      factor("supply", rules.supply.effects[unit.supply].defensePercent / 100),
      factor("experience", experienceFactor(rules, unit)),
    ]);
  }
  const tile = getTile(state.map, unit.hex);
  const terrain = rules.terrain.terrains.find((t) => t.id === tile?.terrainId);
  return combine(getUnitType(rules.units, unit.typeId).defense, [
    factor("strength", strengthFactor(rules, unit, hp)),
    factor("terrain", 1 + (terrain?.defenseBonusPercent ?? 0) / 100),
    factor("fortification", 1 + fortificationPercent(state, rules, unit.hex) / 100),
    factor("embarked", 1 + (isEmbarked(state, rules, unit) ? rules.combat.embarkedDefensePercent : 0) / 100),
    factor("walls", 1 + wallsPercent(state, rules, unit) / 100),
    factor("position", 1 + (unit.holding ? rules.combat.holdPositionPercent : 0) / 100),
    factor("supply", rules.supply.effects[unit.supply].defensePercent / 100),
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

/** Checks whether `attacker` may attack `target` (ignores whose turn it is). */
export function checkAttack(state: GameState, rules: GameRules, attackerId: string, targetId: string): AttackRejection | null {
  const attacker = state.units[attackerId];
  const target = state.units[targetId];
  if (!attacker || !target) return { ok: false, reason: "unknown-unit" };
  if (attacker.ownerId === target.ownerId) return { ok: false, reason: "not-enemy" };
  if (!atWar(state, attacker.ownerId, target.ownerId)) return { ok: false, reason: "at-peace" };
  if (isCargo(state, rules, target)) return { ok: false, reason: "target-aboard" };
  if (hexDistance(attacker.hex, target.hex) !== 1) return { ok: false, reason: "not-adjacent" };
  const domain = unitDomain(rules, attacker);
  if (getUnitType(rules.units, attacker.typeId).attack <= 0 || domain === "air") return { ok: false, reason: "cannot-attack" };
  if (isEmbarked(state, rules, attacker)) return { ok: false, reason: "at-sea" };
  // Swords do not reach ships, and ships do not climb ashore; both need guns for that.
  if (domain === "land" && isWater(state, rules, target.hex)) return { ok: false, reason: "target-at-sea" };
  if (domain === "sea" && !isWater(state, rules, target.hex)) return { ok: false, reason: "target-on-land" };
  const needed = rules.combat.minMovesToAttack;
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
  return previewStrike(state, rules, state.units[attackerId]!, state.units[targetId]!, "melee");
}

/**
 * Whether `attacker` may bombard `target` (design doc 7.1): needs a ranged attack,
 * the target within range and in sight, and no movement this turn. Ignores whose turn it is.
 */
export function checkBombard(state: GameState, rules: GameRules, attackerId: string, targetId: string): BombardRejection | null {
  const attacker = state.units[attackerId];
  const target = state.units[targetId];
  if (!attacker || !target) return { ok: false, reason: "unknown-unit" };
  if (attacker.ownerId === target.ownerId) return { ok: false, reason: "not-enemy" };
  if (!atWar(state, attacker.ownerId, target.ownerId)) return { ok: false, reason: "at-peace" };
  if (isCargo(state, rules, target)) return { ok: false, reason: "target-aboard" };
  const type = getUnitType(rules.units, attacker.typeId);
  if (!type.rangedAttack) return { ok: false, reason: "cannot-bombard" };
  const distance = hexDistance(attacker.hex, target.hex);
  if (distance > type.range) return { ok: false, reason: "out-of-range", distance, range: type.range };
  if (attacker.movesLeft < type.movementPoints) return { ok: false, reason: "moved-this-turn" };
  if (isEmbarked(state, rules, attacker)) return { ok: false, reason: "at-sea" };
  const blockedAt = domainOf(type) === "air" ? null : lineOfSightBlocker(state, rules, attacker.hex, target.hex);
  if (blockedAt) return { ok: false, reason: "no-line-of-sight", blockedAt };
  // Fire needs a scouted target (design doc 7.1): some unit or city of the shooter must see it.
  if (!canSee(state, rules, attacker.ownerId, target.hex)) return { ok: false, reason: "not-visible" };
  return null;
}

export function previewBombard(
  state: GameState,
  rules: GameRules,
  attackerId: string,
  targetId: string,
): AttackPreview | BombardRejection {
  const rejection = checkBombard(state, rules, attackerId, targetId);
  if (rejection) return rejection;
  return previewStrike(state, rules, state.units[attackerId]!, state.units[targetId]!, "ranged");
}

/**
 * How the target strikes back (design doc 6.5): after melee always in melee; after
 * bombardment only if the attacker is within the target's range, with its ranged
 * attack if it has one (point-blank melee otherwise).
 */
export function counterKind(rules: GameRules, attacker: Unit, target: Unit, kind: StrikeKind): StrikeKind | null {
  const sameDomain = unitDomain(rules, attacker) === unitDomain(rules, target);
  if (kind === "melee") return sameDomain ? "melee" : null;
  // Aircraft are out of reach for everything but fighters (interceptorFor).
  if (unitDomain(rules, attacker) === "air") return null;
  const type = getUnitType(rules.units, target.typeId);
  const distance = hexDistance(attacker.hex, target.hex);
  if (distance > type.range) return null;
  if (type.rangedAttack) return "ranged";
  return distance === 1 && sameDomain ? "melee" : null;
}

/** The best enemy fighter that reaches the target of an air raid; it strikes at the attacker whatever becomes of the target. */
export function interceptorFor(state: GameState, rules: GameRules, attacker: Unit, target: Unit): Unit | null {
  if (unitDomain(rules, attacker) !== "air") return null;
  let best: { unit: Unit; attack: number } | null = null;
  for (const unit of Object.values(state.units)) {
    const type = getUnitType(rules.units, unit.typeId);
    if (!type.intercepts || unit.id === target.id || !atWar(state, unit.ownerId, attacker.ownerId)) continue;
    if (unit.ownerId !== target.ownerId || hexDistance(unit.hex, target.hex) > type.range) continue;
    const attack = effectiveAttack(rules, unit, attacker).total;
    if (!best || attack > best.attack) best = { unit, attack };
  }
  return best?.unit ?? null;
}

export function interceptDamage(state: GameState, rules: GameRules, attacker: Unit, fighter: Unit): DamageRange {
  const defense = effectiveDefense(state, rules, attacker, attacker.currentHp, true).total;
  return damageRange(rules, effectiveAttack(rules, fighter, attacker).total, defense, attacker.currentHp);
}

function previewStrike(state: GameState, rules: GameRules, attacker: Unit, target: Unit, kind: StrikeKind): AttackPreview {
  const attackerId = attacker.id;
  const targetId = target.id;
  const attack = effectiveAttack(rules, attacker, target, attacker.currentHp, kind);
  const defense = effectiveDefense(state, rules, target);
  const damage = damageRange(rules, attack.total, defense.total, target.currentHp);
  const destroyChancePercent = damage.outcomes
    .filter((o) => o.damage >= target.currentHp)
    .reduce((sum, o) => sum + o.chancePercent, 0);

  const fighter = interceptorFor(state, rules, attacker, target);
  if (fighter) {
    const { min, max } = interceptDamage(state, rules, attacker, fighter);
    return { kind, attackerId, targetId, attack, defense, damage, destroyChancePercent, counter: { min, max }, interceptorId: fighter.id };
  }

  // A surviving defender strikes back if it can reach the attacker (design doc 6.5).
  const counterWith = counterKind(rules, attacker, target, kind);
  const counterRanges =
    counterWith === null
      ? []
      : damage.outcomes
          .filter((o) => o.damage < target.currentHp)
          .map((o) => counterDamage(state, rules, attacker, target, target.currentHp - o.damage, counterWith));
  const counter =
    counterRanges.length === 0
      ? null
      : { min: Math.min(...counterRanges.map((r) => r.min)), max: Math.max(...counterRanges.map((r) => r.max)) };

  return { kind, attackerId, targetId, attack, defense, damage, destroyChancePercent, counter };
}

/** Damage range of the target striking back at the attacker with `targetHp` left. */
export function counterDamage(
  state: GameState,
  rules: GameRules,
  attacker: Unit,
  target: Unit,
  targetHp: number,
  kind: StrikeKind = "melee",
): DamageRange {
  const attack = effectiveAttack(rules, target, attacker, targetHp, kind);
  const defense = effectiveDefense(state, rules, attacker);
  return damageRange(rules, attack.total, defense.total, attacker.currentHp);
}

export type GroupStrike = { readonly attackerId: string; readonly kind: StrikeKind };

export type GroupAttackRejection =
  | { readonly ok: false; readonly reason: "empty-group" | "mixed-owners" | "unknown-unit" | "no-enemy" | "no-attackers" };

/**
 * Joint attack of a command group on one hex (design doc 13, phase 2): ranged
 * units fire first, then melee units strike, each in group order. Only units
 * that may strike at the start take part; the attack stops once the hex is empty.
 */
export function planGroupAttack(
  state: GameState,
  rules: GameRules,
  unitIds: readonly string[],
  h: Hex,
): { readonly ok: true; readonly strikes: readonly GroupStrike[] } | GroupAttackRejection {
  if (unitIds.length === 0) return { ok: false, reason: "empty-group" };
  const units = unitIds.map((id) => state.units[id]);
  if (units.some((u) => !u)) return { ok: false, reason: "unknown-unit" };
  const ownerId = units[0]!.ownerId;
  if (units.some((u) => u!.ownerId !== ownerId)) return { ok: false, reason: "mixed-owners" };
  const enemies = unitsAt(state, h).filter((u) => atWar(state, u.ownerId, ownerId));
  if (enemies.length === 0) return { ok: false, reason: "no-enemy" };

  const ranged: GroupStrike[] = [];
  const melee: GroupStrike[] = [];
  for (const unit of units as Unit[]) {
    if (enemies.some((e) => !checkBombard(state, rules, unit.id, e.id))) ranged.push({ attackerId: unit.id, kind: "ranged" });
    else if (enemies.some((e) => !checkAttack(state, rules, unit.id, e.id))) melee.push({ attackerId: unit.id, kind: "melee" });
  }
  const strikes = [...ranged, ...melee];
  return strikes.length > 0 ? { ok: true, strikes } : { ok: false, reason: "no-attackers" };
}

/**
 * Enemy unit on `h` that is easiest to hit: lowest effective defense divided by the
 * attacker's class modifier against it (ties by creation order).
 */
export function autoTarget(state: GameState, rules: GameRules, attackerId: string, h: Hex): Unit | null {
  const attacker = state.units[attackerId];
  if (!attacker) return null;
  let best: { unit: Unit; resistance: number } | null = null;
  for (const unit of unitsAt(state, h)) {
    if (!atWar(state, unit.ownerId, attacker.ownerId) || isCargo(state, rules, unit)) continue;
    const resistance = effectiveDefense(state, rules, unit).total / classModifier(rules, attacker, unit);
    if (!best || resistance < best.resistance) best = { unit, resistance };
  }
  return best?.unit ?? null;
}
