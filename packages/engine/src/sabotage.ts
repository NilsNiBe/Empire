import { cityAt } from "./cities";
import { hexKey, hexNeighbors, type Hex } from "./hex";
import { edgeKey } from "./map";
import { atWar } from "./diplomacy";
import { unitDomain } from "./domain";
import { isIntact, railNetwork } from "./rail";
import type { GameRules, GameState } from "./state";
import { getUnitType } from "./units";

/**
 * Sabotage and repair of railways: a fighting unit standing on track outside
 * cities can tear it up, pioneers on the spot repair it for free. Torn-up track
 * stays on the map but carries neither trains nor supply.
 */

export type RailWorkRejection =
  | { readonly ok: false; readonly reason: "unknown-unit" | "not-your-unit" | "cannot-sabotage" | "cannot-repair-rail" }
  | { readonly ok: false; readonly reason: "no-track" | "track-in-city" | "track-intact" | "at-peace" }
  | { readonly ok: false; readonly reason: "not-enough-moves"; readonly needed: number; readonly movesLeft: number };

export type RailWorkEvent = {
  readonly type: "railSabotaged" | "railRepaired";
  readonly hex: Hex;
  readonly unitId: string;
  readonly playerId: string;
  /** Track segments destroyed or repaired. */
  readonly segments: number;
};

function edgesAt(state: GameState, h: Hex): string[] {
  return hexNeighbors(h).map((n) => edgeKey(h, n)).filter((key) => state.map.railEdges[key]);
}

/** Keys of the torn-up segments touching `h`. */
export function brokenEdgesAt(state: GameState, h: Hex): string[] {
  return edgesAt(state, h).filter((key) => state.brokenRails[key]);
}

function intactEdgesAt(state: GameState, h: Hex): string[] {
  return hexNeighbors(h).filter((n) => isIntact(state, h, n)).map((n) => edgeKey(h, n));
}

/** The game without a unit: standing on track, it already interrupts the line it is about to judge. */
export function withoutUnit(state: GameState, unitId: string): GameState {
  const { [unitId]: _removed, ...units } = state.units;
  return { ...state, units };
}

export function checkSabotage(state: GameState, rules: GameRules, unitId: string): RailWorkRejection | null {
  const unit = state.units[unitId];
  if (!unit) return { ok: false, reason: "unknown-unit" };
  if (unit.ownerId !== state.currentPlayerId) return { ok: false, reason: "not-your-unit" };
  if (getUnitType(rules.units, unit.typeId).attack <= 0 || unitDomain(rules, unit) !== "land") return { ok: false, reason: "cannot-sabotage" };
  if (intactEdgesAt(state, unit.hex).length === 0) return { ok: false, reason: "no-track" };
  if (cityAt(state, unit.hex)) return { ok: false, reason: "track-in-city" };
  const partners = state.players.filter((p) => p.id !== unit.ownerId && !atWar(state, p.id, unit.ownerId));
  const without = withoutUnit(state, unitId);
  if (partners.some((p) => railNetwork(without, p.id).has(hexKey(unit.hex)))) return { ok: false, reason: "at-peace" };
  if (unit.movesLeft < 1) return { ok: false, reason: "not-enough-moves", needed: 1, movesLeft: unit.movesLeft };
  return null;
}

/** The game with every segment at `h` torn up, without a unit doing it (also used by the AI to judge the effect). */
export function withTrackBroken(state: GameState, h: Hex): GameState {
  return { ...state, brokenRails: { ...state.brokenRails, ...Object.fromEntries(intactEdgesAt(state, h).map((k) => [k, true as const])) } };
}

export function withTrackRepaired(state: GameState, h: Hex): GameState {
  const brokenRails = { ...state.brokenRails };
  for (const key of brokenEdgesAt(state, h)) delete brokenRails[key];
  return { ...state, brokenRails };
}

function finish(state: GameState, unitId: string, type: RailWorkEvent["type"], segments: number): { state: GameState; events: RailWorkEvent[] } {
  const unit = state.units[unitId]!;
  return {
    state: { ...state, units: { ...state.units, [unitId]: { ...unit, movesLeft: 0, holding: false } } },
    events: [{ type, hex: unit.hex, unitId, playerId: unit.ownerId, segments }],
  };
}

/** Tears up all track at the unit's hex; uses its turn. */
export function sabotage(state: GameState, unitId: string): { state: GameState; events: RailWorkEvent[] } {
  const { hex } = state.units[unitId]!;
  return finish(withTrackBroken(state, hex), unitId, "railSabotaged", intactEdgesAt(state, hex).length);
}

export function checkRepairRail(state: GameState, rules: GameRules, unitId: string): RailWorkRejection | null {
  const unit = state.units[unitId];
  if (!unit) return { ok: false, reason: "unknown-unit" };
  if (unit.ownerId !== state.currentPlayerId) return { ok: false, reason: "not-your-unit" };
  if (!getUnitType(rules.units, unit.typeId).canRepairRail) return { ok: false, reason: "cannot-repair-rail" };
  if (edgesAt(state, unit.hex).length === 0) return { ok: false, reason: "no-track" };
  if (brokenEdgesAt(state, unit.hex).length === 0) return { ok: false, reason: "track-intact" };
  if (unit.movesLeft < 1) return { ok: false, reason: "not-enough-moves", needed: 1, movesLeft: unit.movesLeft };
  return null;
}

/** Repairs all torn-up track at the unit's hex; uses its turn. */
export function repairRail(state: GameState, unitId: string): { state: GameState; events: RailWorkEvent[] } {
  const { hex } = state.units[unitId]!;
  return finish(withTrackRepaired(state, hex), unitId, "railRepaired", brokenEdgesAt(state, hex).length);
}
