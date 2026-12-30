import { CITY_TERRAIN_ID, type City } from "./cities";
import { atWar } from "./diplomacy";
import { distanceField } from "./distance";
import { isWater, unitDomain } from "./domain";
import { hexDistance, hexKey, type Hex } from "./hex";
import { rememberedUnits, UNKNOWN_TERRAIN_ID } from "./knowledge";
import { getTile } from "./map";
import { unitsAt, type GameRules, type GameState } from "./state";
import { landOwner } from "./territory";
import { getUnitType, type Unit, type UnitType } from "./units";

/** Helpers shared by the parts of the computer opponent (ai.ts, aiProduction.ts). Not part of the public API. */

/** Enemy units within this distance make a city keep its garrison. */
export const THREAT_RANGE = 4;
/** Settlers look for city sites within this distance. */
export const SETTLE_RANGE = 8;
/** Settlers avoid sites with enemy units this close. */
const SITE_DANGER_RANGE = 3;

export function ownCities(state: GameState, playerId: string): City[] {
  return Object.values(state.cities)
    .filter((c) => c.ownerId === playerId)
    .sort((a, b) => a.id.localeCompare(b.id));
}

/** Fighting land units; ships and aircraft do not hold a city. */
export function militaryAt(state: GameState, rules: GameRules, h: Hex, playerId: string): Unit[] {
  return unitsAt(state, h).filter(
    (u) => u.ownerId === playerId && getUnitType(rules.units, u.typeId).attack > 0 && unitDomain(rules, u) === "land",
  );
}

/** Whether a land unit could walk from one hex to the other. */
export function joinedByLand(state: GameState, rules: GameRules, a: Hex, b: Hex): boolean {
  return distanceField(state, rules, a, "land").has(hexKey(b));
}

/** Waters with fewer hexes than this lead nowhere. */
const OPEN_SEA = 15;

/** Whether ships based at `h` get anywhere: beside it lies more than a pond. */
export function onOpenSea(state: GameState, rules: GameRules, h: Hex): boolean {
  return distanceField(state, rules, h, "sea").size >= OPEN_SEA;
}

/** Whether the player has to cross the sea: no enemy city known, or none to be reached by land. */
export function needsSea(state: GameState, rules: GameRules, playerId: string): boolean {
  if (!state.map.tiles.some((t) => t.terrainId === "sea")) return false;
  const home = ownCities(state, playerId);
  const enemies = Object.values(state.cities).filter((c) => atWar(state, c.ownerId, playerId));
  return home.length > 0 && !enemies.some((e) => home.some((c) => joinedByLand(state, rules, c.hex, e.hex)));
}

/** Units of players at war with `playerId` within `distance` of `h`, those seen lately included. */
export function enemyWithin(state: GameState, h: Hex, playerId: string, distance: number): boolean {
  return knownEnemies(state, playerId).some((u) => hexDistance(u.hex, h) <= distance);
}

const enemyCache = new WeakMap<GameState, Map<string, readonly Unit[]>>();

/** Collected once per state: every unit asks how close they are. */
function knownEnemies(state: GameState, playerId: string): readonly Unit[] {
  let known = enemyCache.get(state);
  if (!known) enemyCache.set(state, (known = new Map()));
  let enemies = known.get(playerId);
  if (!enemies) known.set(playerId, (enemies = [...Object.values(state.units), ...rememberedUnits(state, playerId)].filter((u) => atWar(state, u.ownerId, playerId))));
  return enemies;
}

export function enemyNear(state: GameState, h: Hex, playerId: string): boolean {
  return enemyWithin(state, h, playerId, THREAT_RANGE);
}

/** Capitals, threatened cities and disloyal cities (which could secede) keep a garrison. */
export function needsGarrison(state: GameState, rules: GameRules, city: City): boolean {
  return city.capital || enemyNear(state, city.hex, city.ownerId) || city.loyalty < rules.stability.revoltBelowLoyalty;
}

/** Fighting value of a unit type: its better attack plus its defense. */
export function unitStrength(type: UnitType): number {
  return Math.max(type.attack, type.rangedAttack ?? 0) + type.defense;
}

/** Fighting value of a player's units within `distance` of `h`, scaled by their health. */
export function strengthNear(state: GameState, rules: GameRules, playerId: string, h: Hex, distance: number): number {
  return Object.values(state.units)
    .filter((u) => u.ownerId === playerId && hexDistance(u.hex, h) <= distance)
    .reduce((sum, u) => {
      const type = getUnitType(rules.units, u.typeId);
      return type.attack > 0 ? sum + (unitStrength(type) * u.currentHp) / type.maxHp : sum;
    }, 0);
}

/** Fighting value of everything a player has. */
export function strength(state: GameState, rules: GameRules, playerId: string): number {
  return strengthNear(state, rules, playerId, { q: 0, r: 0 }, Infinity);
}

/** Whether settlers of `playerId` could found a city on `h`, away from enemy units. */
export function isCitySite(state: GameState, rules: GameRules, h: Hex, playerId: string): boolean {
  const tile = getTile(state.map, h);
  if (!tile || tile.terrainId === CITY_TERRAIN_ID || tile.terrainId === UNKNOWN_TERRAIN_ID) return false;
  if (isWater(state, rules, h) || unitsAt(state, h).some((u) => u.ownerId !== playerId)) return false;
  if (enemyWithin(state, h, playerId, SITE_DANGER_RANGE)) return false;
  const owner = landOwner(state, rules, h);
  if (owner !== null && owner !== playerId) return false;
  return Object.values(state.cities).every((c) => hexDistance(c.hex, h) >= rules.cities.minCityDistance);
}

export function maxBy<T>(items: readonly T[], score: (item: T) => number): T | undefined {
  let best: T | undefined;
  let bestScore = -Infinity;
  for (const item of items) {
    const s = score(item);
    if (s > bestScore) {
      best = item;
      bestScore = s;
    }
  }
  return best;
}

export function minBy<T>(items: readonly T[], score: (item: T) => number): T | undefined {
  return maxBy(items, (item) => -score(item));
}
