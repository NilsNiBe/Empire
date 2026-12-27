import { domainOf } from "./domain";
import { effectTotal } from "./effects";
import { withoutGuard } from "./fortification";
import { hexKey, hexNeighbors, parseHexKey, type Hex, type HexKey } from "./hex";
import { edgeKey } from "./map";
import { isPeaceCity } from "./movement";
import { canFit, unitsAt, type GameRules, type GameState } from "./state";
import { getUnitType } from "./units";

/**
 * Rail transport (design doc 5.4): along connected track only, limited by a
 * capacity in space points per player and turn, and a unit that rides the rail
 * uses its whole turn, so it cannot attack in the same turn.
 *
 * Track belongs to whoever holds the cities on it: a player's railway is all
 * intact track connected to an own city. Cities of others and hexes with enemy
 * units interrupt it. It also carries supply (supply.ts).
 */

export type RailRejection =
  | { readonly ok: false; readonly reason: "unknown-unit" | "not-your-unit" | "not-on-rail" | "moved-this-turn" | "same-hex" }
  | { readonly ok: false; readonly reason: "rail-unreachable" | "rail-not-yours" | "cannot-use-rail" }
  | { readonly ok: false; readonly reason: "rail-capacity"; readonly needed: number; readonly left: number }
  | { readonly ok: false; readonly reason: "enemy-occupied"; readonly occupantOwnerId: string }
  | { readonly ok: false; readonly reason: "no-space"; readonly needed: number; readonly free: number }
  | { readonly ok: false; readonly reason: "off-map" | "at-peace" };

/** Whether usable track joins the two adjacent hexes (torn-up track does not, see sabotage.ts). */
export function isIntact(state: GameState, a: Hex, b: Hex): boolean {
  const key = edgeKey(a, b);
  return state.map.railEdges[key] === true && !state.brokenRails[key];
}

/** Usable track at a hex. */
export function hasRail(state: GameState, h: Hex): boolean {
  return hexNeighbors(h).some((n) => isIntact(state, h, n));
}

/** Hexes reachable by rail from `from` for `playerId`: along intact track, never through enemy units or cities of others. */
export function railNetworkFrom(state: GameState, playerId: string, from: Hex): Set<HexKey> {
  const enemy = new Set([
    ...Object.values(state.units).filter((u) => u.ownerId !== playerId).map((u) => hexKey(u.hex)),
    ...Object.values(state.cities).filter((c) => c.ownerId !== playerId).map((c) => hexKey(c.hex)),
  ]);
  const seen = new Set<HexKey>([hexKey(from)]);
  const queue: Hex[] = [from];
  while (queue.length > 0) {
    const here = queue.shift()!;
    for (const next of hexNeighbors(here)) {
      const key = hexKey(next);
      if (seen.has(key) || enemy.has(key) || !isIntact(state, here, next)) continue;
      seen.add(key);
      queue.push(next);
    }
  }
  return seen;
}

const networkCache = new WeakMap<GameState, Map<string, ReadonlySet<HexKey>>>();

/** A player's railway: every track hex connected to one of their cities. Remembered per state, as states never change. */
export function railNetwork(state: GameState, playerId: string): ReadonlySet<HexKey> {
  let byPlayer = networkCache.get(state);
  if (!byPlayer) networkCache.set(state, (byPlayer = new Map()));
  let network = byPlayer.get(playerId);
  if (!network) {
    const joined = new Set<HexKey>();
    for (const city of Object.values(state.cities)) {
      if (city.ownerId !== playerId || joined.has(hexKey(city.hex)) || !hasRail(state, city.hex)) continue;
      for (const key of railNetworkFrom(state, playerId, city.hex)) joined.add(key);
    }
    network = joined;
    byPlayer.set(playerId, network);
  }
  return network;
}

/** Ids of the player's cities joined to the capital by rail, the capital itself left out. */
export function citiesLinkedToCapital(state: GameState, playerId: string): string[] {
  const own = Object.values(state.cities).filter((c) => c.ownerId === playerId);
  const capital = own.find((c) => c.capital);
  if (!capital || !hasRail(state, capital.hex)) return [];
  const network = railNetworkFrom(state, playerId, capital.hex);
  return own.filter((c) => c !== capital && network.has(hexKey(c.hex))).map((c) => c.id).sort();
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
  if (domainOf(type) !== "land") return { ok: false, reason: "cannot-use-rail" };
  if (unit.movesLeft < type.movementPoints) return { ok: false, reason: "moved-this-turn" };
  if (hexKey(unit.hex) === hexKey(to)) return { ok: false, reason: "same-hex" };
  if (isPeaceCity(state, unit.ownerId, to)) return { ok: false, reason: "at-peace" };
  if (!railNetwork(state, unit.ownerId).has(hexKey(unit.hex))) return { ok: false, reason: "rail-not-yours" };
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
    units: { ...state.units, [unitId]: withoutGuard({ ...unit, hex: to, movesLeft: 0, holding: false }) },
    railCapacityUsed: state.railCapacityUsed + getUnitType(rules.units, unit.typeId).spaceCost,
  };
}
