import { effectTotal } from "./effects";
import { hexesInRange, hexKey, hexLine, type Hex, type HexKey } from "./hex";
import { mapAsKnown } from "./knowledge";
import { getTile } from "./map";
import type { GameRules, GameState } from "./state";
import { territory } from "./territory";
import { getUnitType, type Unit } from "./units";

/**
 * Vision (design doc 7.1): every unit and city sees a few hexes around it;
 * hills and mountains add to the sight of units standing on them, and
 * sight-blocking terrain hides what lies behind it. Enemy units are only known
 * while they are seen; land and cities stay known once explored (knowledge.ts).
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

/** How far a unit sees from where it stands. */
export function sightRange(state: GameState, rules: GameRules, unit: Unit): number {
  const terrain = terrainOf(state, rules, unit.hex);
  return getUnitType(rules.units, unit.typeId).sight + (terrain?.sightBonus ?? 0) + effectTotal(state, rules, unit.ownerId, "sight");
}

type Sight = { readonly seen: ReadonlySet<HexKey>; view?: GameState };

/** States never change, so what a player sees is remembered per state. */
const sightCache = new WeakMap<GameState, { readonly rules: GameRules; readonly byPlayer: Map<string, Sight> }>();

function sightOf(state: GameState, rules: GameRules, playerId: string): Sight {
  let cache = sightCache.get(state);
  if (!cache || cache.rules !== rules) {
    cache = { rules, byPlayer: new Map() };
    sightCache.set(state, cache);
  }
  let sight = cache.byPlayer.get(playerId);
  if (!sight) {
    sight = { seen: computeVisible(state, rules, playerId) };
    cache.byPlayer.set(playerId, sight);
  }
  return sight;
}

/** Keys of all hexes a player currently sees. */
export function visibleHexes(state: GameState, rules: GameRules, playerId: string): ReadonlySet<HexKey> {
  return sightOf(state, rules, playerId).seen;
}

function computeVisible(state: GameState, rules: GameRules, playerId: string): Set<HexKey> {
  const seen = new Set<HexKey>();
  const look = (from: Hex, sight: number) => {
    for (const h of hexesSeenFrom(state, rules, from, sight)) seen.add(hexKey(h));
  };
  for (const unit of Object.values(state.units)) {
    if (unit.ownerId === playerId) look(unit.hex, sightRange(state, rules, unit));
  }
  for (const city of Object.values(state.cities)) {
    if (city.ownerId === playerId) look(city.hex, rules.cities.citySight);
  }
  // People keep an eye on their own land.
  for (const [key, city] of territory(state, rules)) if (city.ownerId === playerId) seen.add(key);
  return seen;
}

export function canSee(state: GameState, rules: GameRules, playerId: string, h: Hex): boolean {
  return visibleHexes(state, rules, playerId).has(hexKey(h));
}

/**
 * The state as `playerId` knows it: enemy units outside their vision are removed, and so is
 * everything on hexes they have not explored.
 * Used for display and for planning, by humans and the AI alike; actions are checked against the
 * full state, except that a march is planned with this view and stops at hidden enemies (actions.ts).
 */
export function viewForPlayer(state: GameState, rules: GameRules, playerId: string): GameState {
  const sight = sightOf(state, rules, playerId);
  if (sight.view) return sight.view;
  const { seen } = sight;
  const units = Object.fromEntries(
    Object.values(state.units)
      .filter((u) => u.ownerId === playerId || seen.has(hexKey(u.hex)))
      .map((u) => [u.id, u]),
  );
  const explored = state.knowledge?.[playerId]?.explored;
  if (!explored) {
    sight.view = { ...state, units };
    return sight.view;
  }
  const known = <T>(record: Readonly<Record<HexKey, T>>) => Object.fromEntries(Object.entries(record).filter(([key]) => explored[key]));
  sight.view = {
    ...state,
    units,
    map: mapAsKnown(state.map, explored),
    cities: Object.fromEntries(Object.entries(state.cities).filter(([, c]) => c.ownerId === playerId || explored[hexKey(c.hex)])),
    fortifications: known(state.fortifications),
    depots: known(state.depots),
  };
  return sight.view;
}
