import { hexDistance, hexKey, type Hex } from "./hex";
import { atWar } from "./diplomacy";
import { domainOf, isEmbarked, isWater } from "./domain";
import { getTile } from "./map";
import { unitsAt, type GameRules, type GameState } from "./state";
import { getUnitType, type Unit } from "./units";
import { canSee, lineOfSightBlocker } from "./vision";

/**
 * Field fortifications and holding position (design doc 5.2, 7.2, 9).
 * Fortification levels belong to the hex and help whoever defends it;
 * pioneers build them, artillery shells them down.
 */

export type FortificationRules = {
  /** Defense bonus per fortification level; index 0 is the unfortified hex. */
  readonly fortificationLevelsPercent: readonly number[];
  /** Defense bonus for a unit holding position. */
  readonly holdPositionPercent: number;
};

export type FortificationRejection =
  | { readonly ok: false; readonly reason: "unknown-unit" | "not-your-unit" | "cannot-fortify" | "max-fortification" | "on-water" }
  | { readonly ok: false; readonly reason: "not-enough-moves"; readonly needed: number; readonly movesLeft: number };

export type HoldRejection =
  | { readonly ok: false; readonly reason: "unknown-unit" | "not-your-unit" | "already-holding" | "not-holding" };

export type ShellRejection =
  | { readonly ok: false; readonly reason: "unknown-unit" | "not-your-unit" | "cannot-bombard" | "not-fortified" | "at-peace" | "at-sea" }
  | { readonly ok: false; readonly reason: "out-of-range"; readonly distance: number; readonly range: number }
  | { readonly ok: false; readonly reason: "moved-this-turn" | "not-visible" }
  | { readonly ok: false; readonly reason: "no-line-of-sight"; readonly blockedAt: Hex };

export type FortificationChangedEvent = {
  readonly type: "fortificationChanged";
  readonly hex: Hex;
  readonly level: number;
  /** Unit that built or shelled. */
  readonly unitId: string;
};

export function fortificationLevel(state: GameState, h: Hex): number {
  return state.fortifications[hexKey(h)] ?? 0;
}

export function maxFortificationLevel(rules: GameRules): number {
  return rules.combat.fortificationLevelsPercent.length - 1;
}

export function fortificationPercent(state: GameState, rules: GameRules, h: Hex): number {
  return rules.combat.fortificationLevelsPercent[fortificationLevel(state, h)] ?? 0;
}

function setLevel(state: GameState, h: Hex, level: number): GameState {
  const fortifications = { ...state.fortifications };
  if (level > 0) fortifications[hexKey(h)] = level;
  else delete fortifications[hexKey(h)];
  return { ...state, fortifications };
}

/** Pioneers dig in: +1 level on their hex, using up the rest of their turn. */
export function checkFortify(state: GameState, rules: GameRules, unitId: string): FortificationRejection | null {
  const unit = state.units[unitId];
  if (!unit) return { ok: false, reason: "unknown-unit" };
  if (unit.ownerId !== state.currentPlayerId) return { ok: false, reason: "not-your-unit" };
  if (!getUnitType(rules.units, unit.typeId).canFortify) return { ok: false, reason: "cannot-fortify" };
  if (isWater(state, rules, unit.hex)) return { ok: false, reason: "on-water" };
  if (unit.movesLeft < 1) return { ok: false, reason: "not-enough-moves", needed: 1, movesLeft: unit.movesLeft };
  if (fortificationLevel(state, unit.hex) >= maxFortificationLevel(rules)) return { ok: false, reason: "max-fortification" };
  return null;
}

export function fortify(state: GameState, unitId: string): { state: GameState; events: FortificationChangedEvent[] } {
  const unit = state.units[unitId]!;
  const level = fortificationLevel(state, unit.hex) + 1;
  const next = setLevel(state, unit.hex, level);
  return {
    state: { ...next, units: { ...next.units, [unitId]: { ...unit, movesLeft: 0 } } },
    events: [{ type: "fortificationChanged", hex: unit.hex, level, unitId }],
  };
}

/** Any own unit without that standing order may be told to hold its position. */
export function checkHold(state: GameState, unitId: string): HoldRejection | null {
  const unit = state.units[unitId];
  if (!unit) return { ok: false, reason: "unknown-unit" };
  if (unit.ownerId !== state.currentPlayerId) return { ok: false, reason: "not-your-unit" };
  return unit.guard ? { ok: false, reason: "already-holding" } : null;
}

/**
 * Standing order to hold the position. A unit that has not moved gets the bonus at once, one that
 * has moved from its next turn on. The rest of its movement is used up.
 */
export function hold(state: GameState, rules: GameRules, unitId: string): GameState {
  const unit = state.units[unitId]!;
  const unmoved = unit.movesLeft >= getUnitType(rules.units, unit.typeId).movementPoints;
  const holding = unit.holding || unmoved;
  return { ...state, units: { ...state.units, [unitId]: { ...unit, holding, guard: true, movesLeft: 0 } } };
}

export function checkRelease(state: GameState, unitId: string): HoldRejection | null {
  const unit = state.units[unitId];
  if (!unit) return { ok: false, reason: "unknown-unit" };
  if (unit.ownerId !== state.currentPlayerId) return { ok: false, reason: "not-your-unit" };
  return unit.guard || unit.holding ? null : { ok: false, reason: "not-holding" };
}

/** Ends the standing order; the unit waits for orders again. */
export function release(state: GameState, unitId: string): GameState {
  return { ...state, units: { ...state.units, [unitId]: withoutGuard({ ...state.units[unitId]!, holding: false }) } };
}

/** The unit without its standing order, as after any move. */
export function withoutGuard(unit: Unit): Unit {
  const { guard: _ended, ...rest } = unit;
  return rest;
}

/** Artillery shells the fortification of a hex (design doc 7.2): same conditions as bombardment. */
export function checkShell(state: GameState, rules: GameRules, unitId: string, h: Hex): ShellRejection | null {
  const unit = state.units[unitId];
  if (!unit) return { ok: false, reason: "unknown-unit" };
  if (unit.ownerId !== state.currentPlayerId) return { ok: false, reason: "not-your-unit" };
  const type = getUnitType(rules.units, unit.typeId);
  if (!type.rangedAttack) return { ok: false, reason: "cannot-bombard" };
  if (!getTile(state.map, h) || fortificationLevel(state, h) === 0) return { ok: false, reason: "not-fortified" };
  if (unitsAt(state, h).some((u) => u.ownerId !== unit.ownerId && !atWar(state, u.ownerId, unit.ownerId))) {
    return { ok: false, reason: "at-peace" };
  }
  const distance = hexDistance(unit.hex, h);
  if (distance > type.range) return { ok: false, reason: "out-of-range", distance, range: type.range };
  if (unit.movesLeft < type.movementPoints) return { ok: false, reason: "moved-this-turn" };
  if (isEmbarked(state, rules, unit)) return { ok: false, reason: "at-sea" };
  const blockedAt = domainOf(type) === "air" ? null : lineOfSightBlocker(state, rules, unit.hex, h);
  if (blockedAt) return { ok: false, reason: "no-line-of-sight", blockedAt };
  if (!canSee(state, rules, unit.ownerId, h)) return { ok: false, reason: "not-visible" };
  return null;
}

export function shell(state: GameState, unitId: string, h: Hex): { state: GameState; events: FortificationChangedEvent[] } {
  const unit = state.units[unitId]!;
  const level = fortificationLevel(state, h) - 1;
  const next = setLevel(state, h, level);
  return {
    state: { ...next, units: { ...next.units, [unitId]: { ...unit, movesLeft: 0, holding: false } } },
    events: [{ type: "fortificationChanged", hex: h, level, unitId }],
  };
}
