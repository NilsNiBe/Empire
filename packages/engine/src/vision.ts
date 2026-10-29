import { effectTotal } from "./effects";
import { hexesInRange, hexKey, hexLine, type Hex, type HexKey } from "./hex";
import { getTile } from "./map";
import type { GameRules, GameState } from "./state";
import { getUnitType } from "./units";

/**
 * Vision (design doc 7.1): every unit and city sees a few hexes around it;
 * hills and mountains add to the sight of units standing on them, and
 * sight-blocking terrain hides what lies behind it. The map itself and all
 * cities are always known; only units can be hidden.
 */

function terrainOf(state: GameState, rules: GameRules, h: Hex) {
  const terrainId = getTile(state.map, h)?.terrainId;
  return rules.terrain.terrains.find((t) => t.id === terrainId);
}

/** First hex between `from` and `to` (both excluded) whose terrain blocks sight, or null for a clear line. */
export function lineOfSightBlocker(state: GameState, rules: GameRules, from: Hex, to: Hex): Hex | null {
  const between = hexLine(from, to).slice(1, -1);
  return between.find((h) => terrainOf(state, rules, h)?.blocksSight === true) ?? null;
}

/** Hexes seen from `from` with the given sight range, respecting lines of sight. */
export function hexesSeenFrom(state: GameState, rules: GameRules, from: Hex, sight: number): Hex[] {
  return hexesInRange(from, sight).filter((h) => getTile(state.map, h) && !lineOfSightBlocker(state, rules, from, h));
}

/** Keys of all hexes a player currently sees. */
export function visibleHexes(state: GameState, rules: GameRules, playerId: string): Set<HexKey> {
  const seen = new Set<HexKey>();
  const look = (from: Hex, sight: number) => {
    for (const h of hexesSeenFrom(state, rules, from, sight)) seen.add(hexKey(h));
  };
  const bonus = effectTotal(state, rules, playerId, "sight");
  for (const unit of Object.values(state.units)) {
    if (unit.ownerId !== playerId) continue;
    look(unit.hex, getUnitType(rules.units, unit.typeId).sight + (terrainOf(state, rules, unit.hex)?.sightBonus ?? 0) + bonus);
  }
  for (const city of Object.values(state.cities)) {
    if (city.ownerId === playerId) look(city.hex, rules.cities.citySight);
  }
  return seen;
}

export function canSee(state: GameState, rules: GameRules, playerId: string, h: Hex): boolean {
  return visibleHexes(state, rules, playerId).has(hexKey(h));
}

/**
 * The state as `playerId` knows it: enemy units outside their vision are removed.
 * For display and planning only; actions are always checked against the full state.
 */
export function viewForPlayer(state: GameState, rules: GameRules, playerId: string): GameState {
  const seen = visibleHexes(state, rules, playerId);
  const units = Object.fromEntries(
    Object.values(state.units)
      .filter((u) => u.ownerId === playerId || seen.has(hexKey(u.hex)))
      .map((u) => [u.id, u]),
  );
  return { ...state, units };
}
