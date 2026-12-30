import type { Action } from "./actions";
import { isCitySite, maxBy, militaryAt, minBy, needsGarrison, onOpenSea, ownCities } from "./aiCommon";
import { cityAt } from "./cities";
import { atWar } from "./diplomacy";
import { distanceField } from "./distance";
import { checkBase, isWater, unitDomain } from "./domain";
import { hexDistance, hexEquals, hexKey, hexNeighbors, type Hex } from "./hex";
import { UNKNOWN_TERRAIN_ID } from "./knowledge";
import { getTile } from "./map";
import { moveTargets, stepCost } from "./movement";
import { unitsAt, usedSpace, type GameRules, type GameState } from "./state";
import { cargoOf, checkBoard, freeCargoSpace, transportsAt } from "./transport";
import { getUnitType, type Unit } from "./units";

/**
 * How the computer opponent crosses the sea: units with nothing left to do on
 * their own land gather in a harbor and board, ships fetch them, sail to the
 * shore closest to their goal and wait there until everybody is on land.
 */

/** Space points a harbor keeps free, so that a ship can call. */
const SHIP_BERTH = 4;
/** Settlers do not look further than this across the water. */
const OVERSEAS_RANGE = 14;
/** Goals considered for one trip, the nearest first. */
const MAX_GOALS = 4;
/** One more ship for this many waiting units, up to the maximum. */
const UNITS_PER_TRANSPORT = 4;
const MAX_TRANSPORTS = 6;
/** A ship with less room than this has no reason to wait for more passengers. */
const SMALLEST_UNIT = 2;

function isTransport(rules: GameRules, unit: Unit): boolean {
  return (getUnitType(rules.units, unit.typeId).transportCapacity ?? 0) > 0;
}

export function hasTransport(state: GameState, rules: GameRules, playerId: string): boolean {
  return Object.values(state.units).some((u) => u.ownerId === playerId && isTransport(rules, u));
}

/** Harbors whose ships could carry units. */
function harbors(state: GameState, rules: GameRules, playerId: string) {
  const bases = new Set(rules.units.unitTypes.filter((t) => t.transportCapacity).map((t) => t.needsBuilding));
  return ownCities(state, playerId).filter((c) => c.buildings.some((b) => bases.has(b)) && onOpenSea(state, rules, c.hex));
}

const goalCache = new WeakMap<GameState, Map<string, readonly Hex[]>>();

/** Asked for by every unit, so the goals of a player are collected once per state. */
function goalsFor(state: GameState, kind: "sites" | "enemies", playerId: string, find: () => Hex[]): readonly Hex[] {
  let known = goalCache.get(state);
  if (!known) goalCache.set(state, (known = new Map()));
  const key = `${kind}|${playerId}`;
  let goals = known.get(key);
  if (!goals) known.set(key, (goals = find()));
  return goals;
}

/** Places for a new city anywhere. */
function citySites(state: GameState, rules: GameRules, playerId: string): readonly Hex[] {
  return goalsFor(state, "sites", playerId, () => state.map.tiles.map((t) => t.hex).filter((h) => isCitySite(state, rules, h, playerId)));
}

/** Enemy cities; as long as none is known, shores whose hinterland nobody has seen. */
function enemyGoals(state: GameState, rules: GameRules, playerId: string): readonly Hex[] {
  return goalsFor(state, "enemies", playerId, () => {
    const cities = Object.values(state.cities).filter((c) => atWar(state, c.ownerId, playerId)).map((c) => c.hex);
    if (cities.length > 0) return cities;
    const unknown = (h: Hex) => getTile(state.map, h)?.terrainId === UNKNOWN_TERRAIN_ID;
    return state.map.tiles.map((t) => t.hex).filter((h) => !unknown(h) && !isWater(state, rules, h) && hexNeighbors(h).some(unknown));
  });
}

/** Where a kind of land unit wants to be: enemy cities or unexplored land, or places for a new city. */
function goalsOf(state: GameState, rules: GameRules, unit: Unit): readonly Hex[] {
  const type = getUnitType(rules.units, unit.typeId);
  if (type.foundsCity) return citySites(state, rules, unit.ownerId).filter((h) => hexDistance(h, unit.hex) <= OVERSEAS_RANGE);
  return type.attack > 0 ? enemyGoals(state, rules, unit.ownerId) : [];
}

/** Whether a city of the player could use ships to settle or to reach its enemies. */
export function overseasSites(state: GameState, rules: GameRules, city: Hex, playerId: string): boolean {
  const onFoot = distanceField(state, rules, city, "land");
  const sites = citySites(state, rules, playerId).filter((h) => hexDistance(h, city) <= OVERSEAS_RANGE);
  return sites.length > 0 && !sites.some((h) => onFoot.has(hexKey(h)));
}

/** Units that have nothing left to do on their side of the water. */
export function waitingUnits(state: GameState, rules: GameRules, playerId: string): number {
  return Object.values(state.units).filter((u) => u.ownerId === playerId && !u.aboard && overseasGoals(state, rules, u).length > 0).length;
}

/** Ships that would keep everybody waiting moving. */
export function wantedTransports(state: GameState, rules: GameRules, playerId: string): number {
  return Math.min(MAX_TRANSPORTS, 1 + Math.floor(waitingUnits(state, rules, playerId) / UNITS_PER_TRANSPORT));
}

/** Units without work make room in a full city, so that it can go on building and ships can call. */
export function makeRoom(state: GameState, rules: GameRules, unit: Unit): Action | null {
  const city = cityAt(state, unit.hex);
  if (city?.ownerId !== unit.ownerId || usedSpace(state, rules, unit.hex) <= rules.units.hexCapacity - SHIP_BERTH || !canLeave(state, rules, unit)) return null;
  const outside = moveTargets(state, rules, unit.id).filter((r) => !cityAt(state, r.hex) && !isWater(state, rules, r.hex));
  const best = minBy(outside, (r) => r.cost);
  return best ? { type: "moveUnit", unitId: unit.id, to: best.hex } : null;
}

/** Goals of a land unit when none of them can be reached on foot; empty when there is work on this side of the water. */
export function overseasGoals(state: GameState, rules: GameRules, unit: Unit): readonly Hex[] {
  const type = getUnitType(rules.units, unit.typeId);
  if (unitDomain(rules, unit) !== "land") return [];
  const goals = goalsOf(state, rules, unit);
  if (goals.length === 0) return [];
  if (isWater(state, rules, unit.hex)) return goals;
  const onFoot = distanceField(state, rules, unit.hex, "land", type.movementPoints);
  return goals.some((h) => onFoot.has(hexKey(h))) ? [] : goals;
}

/** Free to leave: not the only defender of a city that needs one. */
function canLeave(state: GameState, rules: GameRules, unit: Unit): boolean {
  const city = cityAt(state, unit.hex);
  if (getUnitType(rules.units, unit.typeId).foundsCity || city?.ownerId !== unit.ownerId) return true;
  return !needsGarrison(state, rules, city) || militaryAt(state, rules, city.hex, unit.ownerId).filter((u) => !u.aboard).length > 1;
}

/** A passenger goes ashore as soon as a goal can be reached from there on foot. */
export function landingAction(state: GameState, rules: GameRules, unit: Unit): Action | null {
  const goals = goalsOf(state, rules, unit);
  const moves = getUnitType(rules.units, unit.typeId).movementPoints;
  const way = (h: Hex) => Math.min(Infinity, ...goals.map((g) => distanceField(state, rules, g, "land", moves).get(hexKey(h)) ?? Infinity));
  const shore = minBy(
    moveTargets(state, rules, unit.id).filter((r) => !isWater(state, rules, r.hex) && way(r.hex) < Infinity),
    (r) => way(r.hex) * 100 + r.cost,
  );
  return shore ? { type: "moveUnit", unitId: unit.id, to: shore.hex } : null;
}

/**
 * Sends a unit whose goals all lie overseas to the nearest harbor and aboard. Undefined when
 * it has other things to do or no harbor to go to, null when it waits.
 */
export function crossingAction(state: GameState, rules: GameRules, unit: Unit, walk: (to: Hex) => Action | null): Action | null | undefined {
  if (unit.aboard) return null;
  if (!hasTransport(state, rules, unit.ownerId) || overseasGoals(state, rules, unit).length === 0 || !canLeave(state, rules, unit)) return undefined;
  const reach = distanceField(state, rules, unit.hex, "land", getUnitType(rules.units, unit.typeId).movementPoints);
  const harbor = minBy(
    harbors(state, rules, unit.ownerId).filter((c) => reach.has(hexKey(c.hex))),
    (c) => reach.get(hexKey(c.hex))!,
  );
  if (!harbor) return undefined;
  if (hexEquals(harbor.hex, unit.hex)) {
    if (!checkBoard(state, rules, unit.id)) return { type: "boardShip", unitId: unit.id };
    return transportsAt(state, rules, unit.ownerId, unit.hex).length > 0 ? null : makeRoom(state, rules, unit);
  }
  // Do not block the harbor for the ship everybody is waiting for.
  const space = getUnitType(rules.units, unit.typeId).spaceCost;
  const crowded = transportsAt(state, rules, unit.ownerId, harbor.hex).length === 0 && usedSpace(state, rules, harbor.hex) + space > rules.units.hexCapacity - SHIP_BERTH;
  if (crowded && moveTargets(state, rules, unit.id).some((r) => hexEquals(r.hex, harbor.hex))) return null;
  return walk(harbor.hex);
}

/** The water hex from which the passengers reach one of their goals soonest, with the way there. */
function landingPlace(state: GameState, rules: GameRules, ship: Unit, passengers: readonly Unit[]): Hex | null {
  const reach = distanceField(state, rules, ship.hex, "sea");
  const goals = [...new Map(passengers.flatMap((u) => goalsOf(state, rules, u)).map((h) => [hexKey(h), h])).values()]
    .sort((a, b) => hexDistance(a, ship.hex) - hexDistance(b, ship.hex))
    .slice(0, MAX_GOALS);
  const weakest = Math.min(...passengers.map((u) => getUnitType(rules.units, u.typeId).movementPoints));
  let best: { hex: Hex; score: number } | null = null;
  for (const goal of goals) {
    const onFoot = distanceField(state, rules, goal, "land", weakest);
    for (const { hex } of state.map.tiles) {
      const sea = reach.get(hexKey(hex));
      if (sea === undefined || !isWater(state, rules, hex) || unitsAt(state, hex).some((u) => u.ownerId !== ship.ownerId)) continue;
      for (const shore of hexNeighbors(hex)) {
        const walk = onFoot.get(hexKey(shore));
        if (walk === undefined || isWater(state, rules, shore) || (stepCost(state, rules, hex, shore) ?? Infinity) > weakest) continue;
        const city = cityAt(state, shore);
        if ((city && city.ownerId !== ship.ownerId) || unitsAt(state, shore).some((u) => u.ownerId !== ship.ownerId)) continue;
        const score = sea + walk;
        if (!best || score < best.score) best = { hex, score };
      }
    }
  }
  return best?.hex ?? null;
}

/**
 * What a ship does for passengers: carries those aboard to their goal, or fetches waiting ones.
 * Undefined when nobody needs it, null when it waits.
 */
export function ferryAction(state: GameState, rules: GameRules, ship: Unit, sail: (to: Hex) => Action | null): Action | null | undefined {
  if (!isTransport(rules, ship)) return undefined;
  const me = ship.ownerId;
  const passengers = cargoOf(state, ship);
  const wantsAboard = (u: Unit) => u.ownerId === me && !u.aboard && overseasGoals(state, rules, u).length > 0 && canLeave(state, rules, u);
  if (passengers.length > 0) {
    const inHarbor = cityAt(state, ship.hex)?.ownerId === me;
    const free = freeCargoSpace(state, rules, ship);
    // Those who still board next turn are worth waiting for.
    if (inHarbor && free >= SMALLEST_UNIT && unitsAt(state, ship.hex).some((u) => wantsAboard(u) && getUnitType(rules.units, u.typeId).spaceCost <= free)) return null;
    const place = landingPlace(state, rules, ship, passengers);
    if (place) return hexEquals(place, ship.hex) ? null : sail(place);
    // Nothing left to go to: bring them home.
    if (inHarbor) return null;
    const home = nearestHarbor(state, rules, ship);
    return home ? sail(home) : null;
  }
  const waiting = Object.values(state.units).filter((u) => unitDomain(rules, u) === "land" && !isWater(state, rules, u.hex) && wantsAboard(u));
  if (waiting.length === 0) return undefined;
  const reach = distanceField(state, rules, ship.hex, "sea");
  const calls = harbors(state, rules, me).filter((c) => {
    if (checkBase(state, rules, ship, c.hex) || !(hexEquals(c.hex, ship.hex) || reach.has(hexKey(c.hex)))) return false;
    const served = transportsAt(state, rules, me, c.hex).some((s) => s.id !== ship.id && freeCargoSpace(state, rules, s) >= SMALLEST_UNIT);
    return !served && waiting.some((u) => distanceField(state, rules, c.hex, "land").has(hexKey(u.hex)));
  });
  const near = (h: Hex) => waiting.filter((u) => hexDistance(u.hex, h) <= 2).length;
  const call = maxBy(calls, (c) => near(c.hex) * 5 - (reach.get(hexKey(c.hex)) ?? 0));
  if (!call) return undefined;
  return hexEquals(call.hex, ship.hex) ? null : sail(call.hex);
}

function nearestHarbor(state: GameState, rules: GameRules, ship: Unit): Hex | null {
  const reach = distanceField(state, rules, ship.hex, "sea");
  const options = harbors(state, rules, ship.ownerId).filter((c) => !checkBase(state, rules, ship, c.hex) && reach.has(hexKey(c.hex)));
  return minBy(options, (c) => reach.get(hexKey(c.hex))!)?.hex ?? null;
}

