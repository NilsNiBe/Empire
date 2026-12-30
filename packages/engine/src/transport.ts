import { cityAt } from "./cities";
import { domainOf, isWater } from "./domain";
import { hexEquals, type Hex } from "./hex";
import { unitsAt, type GameRules, type GameState } from "./state";
import { getUnitType, type Unit } from "./units";

/**
 * Land units cross water aboard ships (`transportCapacity`, in space points).
 * They board from the shore or in a harbor, travel with the ship, cannot be
 * attacked or fight on the way, and go ashore on any land beside it. In an own
 * harbor everybody leaves the ship. A ship that sinks takes its passengers along.
 */

/** Passengers lost with their ship. */
export type CargoLostEvent = { readonly type: "cargoLost"; readonly ownerId: string; readonly unitTypeIds: readonly string[] };

export type BoardRejection =
  | { readonly ok: false; readonly reason: "unknown-unit" | "not-your-unit" | "cannot-board" | "already-aboard" | "not-aboard" }
  | NoRoomAboard
  | { readonly ok: false; readonly reason: "not-enough-moves"; readonly needed: number; readonly movesLeft: number };

export type NoRoomAboard =
  | { readonly ok: false; readonly reason: "needs-ship" }
  | { readonly ok: false; readonly reason: "ship-full"; readonly needed: number; readonly free: number };

export function cargoOf(state: GameState, ship: Unit): Unit[] {
  return unitsAt(state, ship.hex).filter((u) => u.aboard === ship.id);
}

/** Space points a ship can still take aboard. */
export function freeCargoSpace(state: GameState, rules: GameRules, ship: Unit): number {
  const used = cargoOf(state, ship).reduce((sum, u) => sum + getUnitType(rules.units, u.typeId).spaceCost, 0);
  return (getUnitType(rules.units, ship.typeId).transportCapacity ?? 0) - used;
}

/** Whether the unit is travelling: out at sea aboard a ship, which protects it. */
export function isCargo(state: GameState, rules: GameRules, unit: Unit): boolean {
  return unit.aboard !== undefined && isWater(state, rules, unit.hex);
}

/** Own ships on `h` that can carry land units, the roomiest first. */
export function transportsAt(state: GameState, rules: GameRules, playerId: string, h: Hex): Unit[] {
  return unitsAt(state, h)
    .filter((u) => u.ownerId === playerId && (getUnitType(rules.units, u.typeId).transportCapacity ?? 0) > 0)
    .sort((a, b) => freeCargoSpace(state, rules, b) - freeCargoSpace(state, rules, a));
}

/** Why a land unit finds no place on a ship at `h`, or null when it does. */
export function checkRoomAboard(state: GameState, rules: GameRules, unit: Unit, h: Hex): NoRoomAboard | null {
  const [ship] = transportsAt(state, rules, unit.ownerId, h);
  if (!ship) return { ok: false, reason: "needs-ship" };
  const needed = getUnitType(rules.units, unit.typeId).spaceCost;
  const free = freeCargoSpace(state, rules, ship);
  return needed > free ? { ok: false, reason: "ship-full", needed, free } : null;
}

/** Puts a unit that has reached the ship's hex aboard (call checkRoomAboard first). */
export function takeAboard(state: GameState, rules: GameRules, unit: Unit): GameState {
  const ship = transportsAt(state, rules, unit.ownerId, unit.hex)[0]!;
  return { ...state, units: { ...state.units, [unit.id]: { ...unit, aboard: ship.id } } };
}

/** The unit without its place on a ship. */
export function ashore(unit: Unit): Unit {
  const { aboard: _left, ...rest } = unit;
  return rest;
}

/** Moves the passengers of a ship along to where it is now; in a city they go ashore. */
export function carryAlong(state: GameState, shipId: string, from: Hex): GameState {
  const ship = state.units[shipId]!;
  const passengers = unitsAt(state, from).filter((u) => u.aboard === shipId);
  if (passengers.length === 0) return state;
  const inHarbor = cityAt(state, ship.hex) !== undefined;
  const units = { ...state.units };
  for (const unit of passengers) units[unit.id] = { ...(inHarbor ? ashore(unit) : unit), hex: ship.hex };
  return { ...state, units };
}

/** Boarding a ship lying in the same harbor. */
export function checkBoard(state: GameState, rules: GameRules, unitId: string): BoardRejection | null {
  const unit = state.units[unitId];
  if (!unit) return { ok: false, reason: "unknown-unit" };
  if (unit.ownerId !== state.currentPlayerId) return { ok: false, reason: "not-your-unit" };
  if (domainOf(getUnitType(rules.units, unit.typeId)) !== "land") return { ok: false, reason: "cannot-board" };
  if (unit.aboard) return { ok: false, reason: "already-aboard" };
  const room = checkRoomAboard(state, rules, unit, unit.hex);
  if (room) return room;
  const needed = rules.terrain.embarkedMoveCost;
  return unit.movesLeft < needed ? { ok: false, reason: "not-enough-moves", needed, movesLeft: unit.movesLeft } : null;
}

export function board(state: GameState, rules: GameRules, unitId: string): GameState {
  const { guard: _guard, ...unit } = state.units[unitId]!;
  return takeAboard(state, rules, { ...unit, holding: false, movesLeft: unit.movesLeft - rules.terrain.embarkedMoveCost });
}

/** Leaving the ship is always possible in a harbor; at sea units go ashore by moving. */
export function checkLeaveShip(state: GameState, rules: GameRules, unitId: string): BoardRejection | null {
  const unit = state.units[unitId];
  if (!unit) return { ok: false, reason: "unknown-unit" };
  if (unit.ownerId !== state.currentPlayerId) return { ok: false, reason: "not-your-unit" };
  return !unit.aboard || isWater(state, rules, unit.hex) ? { ok: false, reason: "not-aboard" } : null;
}

export function leaveShip(state: GameState, unitId: string): GameState {
  return { ...state, units: { ...state.units, [unitId]: ashore(state.units[unitId]!) } };
}

/** After any action: whoever is no longer with their ship is ashore, or lost when it sank at sea. */
export function settleCargo(state: GameState, rules: GameRules): { readonly state: GameState; readonly events: readonly CargoLostEvent[] } {
  const passengers = Object.values(state.units).filter((u) => u.aboard !== undefined);
  let units: Record<string, Unit> | null = null;
  const lost = new Map<string, string[]>();
  for (const unit of passengers) {
    const ship = state.units[unit.aboard!];
    if (ship && hexEquals(ship.hex, unit.hex)) continue;
    units ??= { ...state.units };
    if (!ship && isWater(state, rules, unit.hex)) {
      delete units[unit.id];
      lost.set(unit.ownerId, [...(lost.get(unit.ownerId) ?? []), unit.typeId]);
    } else units[unit.id] = ashore(unit);
  }
  if (!units) return { state, events: [] };
  return { state: { ...state, units }, events: [...lost].map(([ownerId, unitTypeIds]) => ({ type: "cargoLost" as const, ownerId, unitTypeIds })) };
}
