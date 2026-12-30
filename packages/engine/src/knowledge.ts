import { hexesInRange, hexKey, type Hex, type HexKey } from "./hex";
import { getTile, parseEdgeKey, type GameMap } from "./map";
import type { GameRules, GameState } from "./state";
import { getUnitType, type Unit } from "./units";
import { hexesSeenFrom, sightRange, visibleHexes } from "./vision";

/**
 * What each player has found out: hexes seen at least once and enemy units
 * seen lately. Games without this record (older saves, the editor, tests) are
 * played on a map everybody knows.
 */

/** An enemy unit where it was last seen. */
export type Sighting = { readonly unit: Unit; readonly turn: number };

export type Knowledge = {
  readonly explored: Readonly<Record<HexKey, true>>;
  readonly sightings: Readonly<Record<string, Sighting>>;
};

/** Terrain id that stands for unexplored hexes in a player's view. */
export const UNKNOWN_TERRAIN_ID = "unknown";
/** Sightings older than this many turns say nothing any more. */
const SIGHTING_TURNS = 3;

export function isExplored(state: GameState, playerId: string, h: Hex): boolean {
  const known = state.knowledge?.[playerId];
  return !known || known.explored[hexKey(h)] === true;
}

/** Starts a game on an unexplored map: everybody knows only the land around their own cities, settlers and units. */
export function startExploration(state: GameState, rules: GameRules): GameState {
  const knowledge = Object.fromEntries(
    state.players.map((p) => {
      const settlers = Object.values(state.units).filter((u) => getUnitType(rules.units, u.typeId).foundsCity);
      const home = [...Object.values(state.cities), ...settlers]
        .filter((c) => c.ownerId === p.id)
        .flatMap((c) => hexesInRange(c.hex, rules.cities.exploredAtStart))
        .filter((h) => getTile(state.map, h));
      const explored = Object.fromEntries(home.map((h) => [hexKey(h), true as const]));
      return [p.id, { explored, sightings: {} }];
    }),
  );
  return state.players.reduce<GameState>((s, p) => learn(s, rules, p.id), { ...state, knowledge });
}

/** Adds what a player sees now, and `passed`: hexes seen on the way there. */
export function learn(state: GameState, rules: GameRules, playerId: string, passed: readonly Hex[] = []): GameState {
  const known = state.knowledge?.[playerId];
  if (!known) return state;
  const visible = visibleHexes(state, rules, playerId);
  const news = [...visible, ...passed.map(hexKey)].filter((key) => !known.explored[key]);
  const explored = news.length === 0 ? known.explored : { ...known.explored, ...Object.fromEntries(news.map((key) => [key, true as const])) };

  const sightings: Record<string, Sighting> = {};
  for (const [id, s] of Object.entries(known.sightings)) {
    // Seeing the place without the unit proves that it has left.
    if (state.turn - s.turn <= SIGHTING_TURNS && !visible.has(hexKey(s.unit.hex))) sightings[id] = s;
  }
  for (const unit of Object.values(state.units)) {
    if (unit.ownerId !== playerId && visible.has(hexKey(unit.hex))) sightings[unit.id] = { unit, turn: state.turn };
  }
  return { ...state, knowledge: { ...state.knowledge, [playerId]: { explored, sightings } } };
}

/** Hexes a unit sees while it marches along `path`. */
export function seenOnTheWay(state: GameState, rules: GameRules, unit: Unit, path: readonly Hex[]): Hex[] {
  if (!state.knowledge) return [];
  return path.flatMap((hex) => hexesSeenFrom(state, rules, hex, sightRange(state, rules, { ...unit, hex })));
}

/** Enemies of `playerId` that are out of sight now but were seen lately, where they stood. */
export function rememberedUnits(state: GameState, playerId: string): Unit[] {
  const sightings = state.knowledge?.[playerId]?.sightings ?? {};
  return Object.values(sightings)
    .map((s) => s.unit)
    .filter((u) => !state.units[u.id]);
}

const mapCache = new WeakMap<GameMap, WeakMap<Knowledge["explored"], GameMap>>();

/** The map with everything unexplored blanked out; the same object as long as nothing new is found. */
export function mapAsKnown(map: GameMap, explored: Knowledge["explored"]): GameMap {
  let cache = mapCache.get(map);
  if (!cache) mapCache.set(map, (cache = new WeakMap()));
  let known = cache.get(explored);
  if (!known) {
    // Rivers and railways show up as soon as one side of the edge has been seen.
    const edges = (all: Readonly<Record<string, true>>) =>
      Object.fromEntries(Object.entries(all).filter(([key]) => parseEdgeKey(key).some((h) => explored[hexKey(h)])));
    known = {
      ...map,
      tiles: map.tiles.map((t) => (explored[hexKey(t.hex)] ? t : { ...t, terrainId: UNKNOWN_TERRAIN_ID })),
      riverEdges: edges(map.riverEdges),
      railEdges: edges(map.railEdges),
      resources: Object.fromEntries(Object.entries(map.resources).filter(([key]) => explored[key])),
    };
    cache.set(explored, known);
  }
  return known;
}
