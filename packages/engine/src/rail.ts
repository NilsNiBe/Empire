import { effectTotal } from "./effects";
import { hexKey, hexNeighbors, parseHexKey, type Hex, type HexKey } from "./hex";
import { edgeKey } from "./map";
import { isPeaceCity } from "./movement";
import { canFit, unitsAt, type GameRules, type GameState } from "./state";
import { getUnitType } from "./units";

/**
 * Rail transport (design doc 5.4): along connected track only, limited by a
 * capacity in space points per player and turn, and a unit that rides the rail
 * uses its whole turn, so it cannot attack in the same turn.
 */

export type RailRejection =
  | { readonly ok: false; readonly reason: "unknown-unit" | "not-your-unit" | "not-on-rail" | "moved-this-turn" | "same-hex" }
  | { readonly ok: false; readonly reason: "rail-unreachable" }
  | { readonly ok: false; readonly reason: "rail-capacity"; readonly needed: number; readonly left: number }
  | { readonly ok: false; readonly reason: "enemy-occupied"; readonly occupantOwnerId: string }
  | { readonly ok: false; readonly reason: "no-space"; readonly needed: number; readonly free: number }
  | { readonly ok: false; readonly reason: "off-map" | "at-peace" };

export function hasRail(state: GameState, h: Hex): boolean {
  return hexNeighbors(h).some((n) => state.map.railEdges[edgeKey(h, n)]);
}

/** Hexes reachable by rail from `from` for `playerId`: along track, never through hexes held by enemy units. */
export function railNetworkFrom(state: GameState, playerId: string, from: Hex): Set<HexKey> {
  const enemy = new Set(Object.values(state.units).filter((u) => u.ownerId !== playerId).map((u) => hexKey(u.hex)));
  const seen = new Set<HexKey>([hexKey(from)]);
  const queue: Hex[] = [from];
  while (queue.length > 0) {
    const here = queue.shift()!;
    for (const next of hexNeighbors(here)) {
      const key = hexKey(next);
      if (seen.has(key) || enemy.has(key) || !state.map.railEdges[edgeKey(here, next)]) continue;
      seen.add(key);
      queue.push(next);
    }
  }
  return seen;
}

/** Space points a player may move by rail per turn, including technology bonuses. */
export function railCapacity(state: GameState, rules: GameRules, playerId: string): number {
  return rules.terrain.railCapacityPerTurn + effectTotal(state, rules, playerId, "railCapacity");
}

export function railCapacityLeft(state: GameState, rules: GameRules): number {
  return railCapacity(state, rules, state.currentPlayerId) - state.railCapacityUsed;
}

export function checkRailMove(state: GameState, rules: GameRules, unitId: string, to: Hex): RailRejection | null {
  const unit = state.units[unitId];
  if (!unit) return { ok: false, reason: "unknown-unit" };
  if (unit.ownerId !== state.currentPlayerId) return { ok: false, reason: "not-your-unit" };
  if (!hasRail(state, unit.hex)) return { ok: false, reason: "not-on-rail" };
  const type = getUnitType(rules.units, unit.typeId);
  if (unit.movesLeft < type.movementPoints) return { ok: false, reason: "moved-this-turn" };
  if (hexKey(unit.hex) === hexKey(to)) return { ok: false, reason: "same-hex" };
  if (isPeaceCity(state, unit.ownerId, to)) return { ok: false, reason: "at-peace" };
  if (!railNetworkFrom(state, unit.ownerId, unit.hex).has(hexKey(to))) {
    const enemy = unitsAt(state, to).find((u) => u.ownerId !== unit.ownerId);
    return enemy ? { ok: false, reason: "enemy-occupied", occupantOwnerId: enemy.ownerId } : { ok: false, reason: "rail-unreachable" };
  }
  const left = railCapacityLeft(state, rules);
  if (type.spaceCost > left) return { ok: false, reason: "rail-capacity", needed: type.spaceCost, left };
  const fit = canFit(state, rules, unit.typeId, unit.ownerId, to);
  if (!fit.ok) return fit;
  return null;
}

/** Rail destinations of a unit right now (empty if it may not use the rail). */
export function railTargets(state: GameState, rules: GameRules, unitId: string): Hex[] {
  const unit = state.units[unitId];
  if (!unit || !hasRail(state, unit.hex)) return [];
  return [...railNetworkFrom(state, unit.ownerId, unit.hex)]
    .map(parseHexKey)
    .filter((h) => checkRailMove(state, rules, unitId, h) === null);
}

export function railMove(state: GameState, rules: GameRules, unitId: string, to: Hex): GameState {
  const unit = state.units[unitId]!;
  return {
    ...state,
    units: { ...state.units, [unitId]: { ...unit, hex: to, movesLeft: 0, holding: false } },
    railCapacityUsed: state.railCapacityUsed + getUnitType(rules.units, unit.typeId).spaceCost,
  };
}
