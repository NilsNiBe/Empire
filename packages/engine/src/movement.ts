import { hexEquals, hexKey, hexNeighbors, parseHexKey, type Hex, type HexKey } from "./hex";
import { atWar } from "./diplomacy";
import { getTile, hasRiverBetween } from "./map";
import { checkBase, isWater, moveMode, unitDomain, type BaseRejection, type MoveMode } from "./domain";
import { UNKNOWN_TERRAIN_ID } from "./knowledge";
import { canFit, unitsAt, usedSpace, type FitResult, type GameRules, type GameState } from "./state";
import { cargoOf, checkRoomAboard, freeCargoSpace, transportsAt, type NoRoomAboard } from "./transport";
import { getUnitType, type Unit } from "./units";

/**
 * Movement rules (design doc 3.4 and 5.1):
 * - Entering a hex costs its terrain moveCost, plus riverCrossingExtraCost when crossing a river.
 * - A path may never cost more than the unit's movesLeft (strict rule).
 * - Friendly hexes may be passed through even when full; enemy hexes block.
 * - The destination must have room for the unit (canFit).
 * - Adjacent enemies have no effect (no zones of control).
 * - Water, ships and aircraft: see domain.ts. Land units may board an own ship
 *   beside the shore, which ends their march (transport.ts).
 */

export type MovePlan =
  | { readonly ok: true; readonly path: readonly Hex[]; readonly cost: number }
  | { readonly ok: false; readonly reason: "unknown-unit" | "off-map" | "same-hex" | "unreachable" | "at-peace" }
  | { readonly ok: false; readonly reason: "too-far"; readonly cost: number; readonly movesLeft: number }
  | { readonly ok: false; readonly reason: "enemy-occupied"; readonly occupantOwnerId: string }
  | { readonly ok: false; readonly reason: "no-space"; readonly needed: number; readonly free: number }
  | NoRoomAboard
  | BaseRejection;

/** Cost to step from `from` into the adjacent hex `to`, or null if that is impossible. */
export function stepCost(state: GameState, rules: GameRules, from: Hex, to: Hex, mode: MoveMode = "land"): number | null {
  const tile = getTile(state.map, to);
  if (!tile) return null;
  const terrain = rules.terrain.terrains.find((t) => t.id === tile.terrainId);
  if (!terrain) return null;
  if (mode === "air") return 1;
  if (terrain.id === UNKNOWN_TERRAIN_ID) return terrain.moveCost;
  if (terrain.water) return mode === "land" ? null : mode === "landing" ? rules.terrain.embarkedMoveCost : terrain.moveCost;
  if (mode === "sea") return terrain.id === CITY_TERRAIN_ID ? 1 : null;
  const river = hasRiverBetween(state.map, from, to) ? rules.terrain.riverCrossingExtraCost : 0;
  return terrain.moveCost + river;
}

export type Step = { readonly key: HexKey; readonly cost: number };

const stepCache = new WeakMap<GameState["map"], { readonly terrain: GameRules["terrain"]; readonly steps: Map<string, readonly Step[]> }>();

/**
 * Steps out of the hex `key` with their cost, in direction order. Terrain never
 * changes without a new map object, so the result is remembered per map.
 */
export function stepsFrom(state: GameState, rules: GameRules, key: HexKey, mode: MoveMode = "land"): readonly Step[] {
  let cache = stepCache.get(state.map);
  if (!cache || cache.terrain !== rules.terrain) {
    cache = { terrain: rules.terrain, steps: new Map() };
    stepCache.set(state.map, cache);
  }
  const id = `${mode}|${key}`;
  let steps = cache.steps.get(id);
  if (!steps) {
    const here = parseHexKey(key);
    steps = hexNeighbors(here).flatMap((next) => {
      const cost = stepCost(state, rules, here, next, mode);
      return cost === null ? [] : [{ key: hexKey(next), cost }];
    });
    cache.steps.set(id, steps);
  }
  return steps;
}

/** Same value as in cities.ts, which depends on this module. */
const CITY_TERRAIN_ID = "city";

type PathNode = { readonly cost: number; readonly prev: HexKey | null };

/**
 * Cheapest paths from the unit's hex to every hex it can pass through,
 * up to `budget` movement points (Dijkstra; ties resolved in direction order).
 */
function findPaths(state: GameState, rules: GameRules, unit: Unit, budget: number): Map<HexKey, PathNode> {
  const nodes = new Map<HexKey, PathNode>([[hexKey(unit.hex), { cost: 0, prev: null }]]);
  const done = new Set<HexKey>();
  const frontier: HexKey[] = [hexKey(unit.hex)];
  const mode = moveMode(state, rules, unit);
  const enemies = new Set(
    mode === "air" ? [] : Object.values(state.units).filter((u) => u.ownerId !== unit.ownerId).map((u) => hexKey(u.hex)),
  );
  // Ships sail around every city that is not one of their harbors.
  if (mode === "sea") for (const c of Object.values(state.cities)) if (checkBase(state, rules, unit, c.hex)) enemies.add(hexKey(c.hex));

  const start = hexKey(unit.hex);
  /** Water hexes where the unit could go aboard; the way ends there. */
  const ships = new Set(
    mode === "land"
      ? Object.values(state.units)
          .filter((u) => u.ownerId === unit.ownerId && u.id !== unit.aboard && unitDomain(rules, u) === "sea")
          .filter((u) => isWater(state, rules, u.hex) && !checkRoomAboard(state, rules, unit, u.hex))
          .map((u) => hexKey(u.hex))
      : [],
  );

  while (frontier.length > 0) {
    // Small maps: a linear scan is fast enough and keeps the order deterministic.
    let bestIndex = 0;
    for (let i = 1; i < frontier.length; i++) {
      if (nodes.get(frontier[i]!)!.cost < nodes.get(frontier[bestIndex]!)!.cost) bestIndex = i;
    }
    const key = frontier.splice(bestIndex, 1)[0]!;
    if (done.has(key)) continue;
    done.add(key);
    const currentCost = nodes.get(key)!.cost;

    if (ships.has(key) && key !== start) continue;
    const boarding = ships.size === 0 ? [] : hexNeighbors(parseHexKey(key)).map(hexKey).filter((k) => ships.has(k)).map((k) => ({ key: k, cost: rules.terrain.embarkedMoveCost }));
    for (const { key: nextKey, cost: step } of [...stepsFrom(state, rules, key, mode), ...boarding]) {
      if (enemies.has(nextKey)) continue;
      const cost = currentCost + step;
      if (cost > budget) continue;
      const known = nodes.get(nextKey);
      if (!known || cost < known.cost) {
        nodes.set(nextKey, { cost, prev: key });
        frontier.push(nextKey);
      }
    }
  }
  return nodes;
}

function buildPath(nodes: Map<HexKey, PathNode>, target: HexKey): Hex[] {
  const path: Hex[] = [];
  for (let key: HexKey | null = target; key !== null; key = nodes.get(key)!.prev) {
    path.push(parseHexKey(key));
  }
  return path.reverse();
}

/** Cities of players at peace with `playerId` may be passed through but not entered (diplomacy.ts). */
export function isPeaceCity(state: GameState, playerId: string, h: Hex): boolean {
  const city = Object.values(state.cities).find((c) => hexEquals(c.hex, h));
  return city !== undefined && city.ownerId !== playerId && !atWar(state, city.ownerId, playerId);
}

/** Checks a move and returns the cheapest path, or the reason it is not allowed. */
export function planMove(state: GameState, rules: GameRules, unitId: string, to: Hex): MovePlan {
  const unit = state.units[unitId];
  if (!unit) return { ok: false, reason: "unknown-unit" };
  if (!getTile(state.map, to)) return { ok: false, reason: "off-map" };
  if (hexEquals(unit.hex, to)) return { ok: false, reason: "same-hex" };
  if (isPeaceCity(state, unit.ownerId, to)) return { ok: false, reason: "at-peace" };
  const base = checkBase(state, rules, unit, to);
  if (base) return base;

  const fit = checkPlace(state, rules, unit, to);
  if (!fit.ok) {
    // off-map was handled above, so only enemy-occupied and no-space remain.
    return fit.reason === "off-map" ? { ok: false, reason: "off-map" } : fit;
  }
  const ship = needsShip(state, rules, unit, to) ? checkRoomAboard(state, rules, unit, to) : null;
  if (ship) return ship;

  return pathWithinMoves(state, rules, unit, to);
}

/** Whether a land unit could only stay on `to` aboard a ship. */
export function needsShip(state: GameState, rules: GameRules, unit: Unit, to: Hex): boolean {
  return moveMode(state, rules, unit) === "land" && isWater(state, rules, to);
}

/** Space a unit needs on its destination: ships bring their passengers. */
function spaceWithCargo(state: GameState, rules: GameRules, unit: Unit): number {
  return [unit, ...cargoOf(state, unit)].reduce((sum, u) => sum + getUnitType(rules.units, u.typeId).spaceCost, 0);
}

/** Like canFit, for a unit with everybody aboard. */
export function checkPlace(state: GameState, rules: GameRules, unit: Unit, to: Hex): FitResult {
  const fit = canFit(state, rules, unit.typeId, unit.ownerId, to);
  if (!fit.ok) return fit;
  const needed = spaceWithCargo(state, rules, unit);
  const free = rules.units.hexCapacity - usedSpace(state, rules, to);
  return needed > free ? { ok: false, reason: "no-space", needed, free } : fit;
}

/** The units of a group that have to move themselves; passengers of ships in the group travel along. */
function withoutPassengers(units: readonly Unit[]): Unit[] {
  const ids = new Set(units.map((u) => u.id));
  return units.filter((u) => !u.aboard || !ids.has(u.aboard));
}

/** Whether the ships on `to` can take all these land units aboard, the largest first. */
function fitsAboard(state: GameState, rules: GameRules, units: readonly Unit[], to: Hex): boolean {
  const ships = transportsAt(state, rules, units[0]!.ownerId, to);
  const free = ships.map((s) => freeCargoSpace(state, rules, s));
  for (const space of units.map((u) => getUnitType(rules.units, u.typeId).spaceCost).sort((a, b) => b - a)) {
    const i = free.indexOf(Math.max(...free));
    if (i < 0 || free[i]! < space) return false;
    free[i]! -= space;
  }
  return true;
}

/** Cheapest path for `unit` to `to` within its movement points (no destination space check). */
function pathWithinMoves(state: GameState, rules: GameRules, unit: Unit, to: Hex): MovePlan {
  const nodes = findPaths(state, rules, unit, Infinity);
  const target = nodes.get(hexKey(to));
  if (!target) return { ok: false, reason: "unreachable" };
  if (target.cost > unit.movesLeft) {
    return { ok: false, reason: "too-far", cost: target.cost, movesLeft: unit.movesLeft };
  }
  return { ok: true, path: buildPath(nodes, hexKey(to)), cost: target.cost };
}

export type UnitMove = { readonly unitId: string; readonly path: readonly Hex[]; readonly cost: number };

/** Problem of a single unit that stops the whole group. */
export type UnitMoveProblem = Exclude<MovePlan, { ok: true }>;
export type BlockedUnit = { readonly unitId: string; readonly problem: UnitMoveProblem };

export type GroupMovePlan =
  | { readonly ok: true; readonly moves: readonly UnitMove[] }
  | { readonly ok: false; readonly reason: "empty-group" | "mixed-owners" | "unknown-unit" | "off-map" | "same-hex" | "at-peace" }
  | { readonly ok: false; readonly reason: "enemy-occupied"; readonly occupantOwnerId: string }
  /** Every unit that cannot reach the destination, so the UI can name all of them. */
  | { readonly ok: false; readonly reason: "units-blocked"; readonly blocked: readonly BlockedUnit[] }
  | { readonly ok: false; readonly reason: "group-no-space"; readonly needed: number; readonly free: number };

/**
 * Command group move (design doc 4.2): every unit takes its own cheapest path
 * and pays its own cost, the destination must be reachable by every unit
 * (so the slowest unit limits the group) and must have room for the whole
 * group. All or nothing: if one unit cannot go, nobody moves.
 */
export function planGroupMove(state: GameState, rules: GameRules, unitIds: readonly string[], to: Hex): GroupMovePlan {
  if (unitIds.length === 0) return { ok: false, reason: "empty-group" };
  const units: Unit[] = [];
  for (const id of new Set(unitIds)) {
    const unit = state.units[id];
    if (!unit) return { ok: false, reason: "unknown-unit" };
    units.push(unit);
  }
  const ownerId = units[0]!.ownerId;
  if (units.some((u) => u.ownerId !== ownerId)) return { ok: false, reason: "mixed-owners" };
  if (!getTile(state.map, to)) return { ok: false, reason: "off-map" };
  if (isPeaceCity(state, ownerId, to)) return { ok: false, reason: "at-peace" };

  const enemy = unitsAt(state, to).find((u) => u.ownerId !== ownerId);
  if (enemy) return { ok: false, reason: "enemy-occupied", occupantOwnerId: enemy.ownerId };

  const movers = withoutPassengers(units).filter((u) => !hexEquals(u.hex, to));
  if (movers.length === 0) return { ok: false, reason: "same-hex" };

  // Group members already on the destination keep their place and are part of usedSpace.
  const needed = movers.reduce((sum, u) => sum + spaceWithCargo(state, rules, u), 0);
  const free = rules.units.hexCapacity - usedSpace(state, rules, to);
  if (needed > free) return { ok: false, reason: "group-no-space", needed, free };
  const boarding = movers.filter((u) => needsShip(state, rules, u, to));

  const moves: UnitMove[] = [];
  const blocked: BlockedUnit[] = [];
  for (const unit of movers) {
    const aboard = !boarding.includes(unit) ? null : (checkRoomAboard(state, rules, unit, to) ?? (fitsAboard(state, rules, boarding, to) ? null : shipFull(state, rules, unit, to)));
    const plan = checkBase(state, rules, unit, to) ?? aboard ?? pathWithinMoves(state, rules, unit, to);
    if (plan.ok) moves.push({ unitId: unit.id, path: plan.path, cost: plan.cost });
    else blocked.push({ unitId: unit.id, problem: plan });
  }
  if (blocked.length > 0) return { ok: false, reason: "units-blocked", blocked };
  return { ok: true, moves };
}

/** The ships have room for this unit, but not for the whole group. */
function shipFull(state: GameState, rules: GameRules, unit: Unit, to: Hex): UnitMoveProblem {
  const free = Math.max(0, ...transportsAt(state, rules, unit.ownerId, to).map((s) => freeCargoSpace(state, rules, s)));
  return { ok: false, reason: "ship-full", needed: getUnitType(rules.units, unit.typeId).spaceCost, free };
}

/** Hexes the whole group can move to this turn (for a single unit this equals moveTargets). */
export function groupMoveTargets(state: GameState, rules: GameRules, unitIds: readonly string[]): Hex[] {
  const units = withoutPassengers(unitIds.map((id) => state.units[id]).filter((u): u is Unit => u !== undefined));
  if (units.length === 0) return [];
  // Hexes every unit can reach (its own hex counts with cost 0).
  const reachable = units.map((unit) => new Set<HexKey>(findPaths(state, rules, unit, unit.movesLeft).keys()));
  const common = [...reachable[0]!].filter((key) => reachable.every((set) => set.has(key)));
  return common.map(parseHexKey).filter((h) => planGroupMove(state, rules, unitIds, h).ok);
}

type MoveTarget = { readonly hex: Hex; readonly cost: number };

const targetCache = new WeakMap<GameState, { readonly rules: GameRules; readonly byUnit: Map<string, readonly MoveTarget[]> }>();

/** All hexes the unit can end its move on this turn, with their cost; remembered per state, as planning asks repeatedly. */
export function moveTargets(state: GameState, rules: GameRules, unitId: string): readonly MoveTarget[] {
  let cache = targetCache.get(state);
  if (!cache || cache.rules !== rules) targetCache.set(state, (cache = { rules, byUnit: new Map() }));
  let targets = cache.byUnit.get(unitId);
  if (!targets) cache.byUnit.set(unitId, (targets = findTargets(state, rules, unitId)));
  return targets;
}

function findTargets(state: GameState, rules: GameRules, unitId: string): MoveTarget[] {
  const unit = state.units[unitId];
  if (!unit) return [];
  const result: { hex: Hex; cost: number }[] = [];
  for (const [key, node] of findPaths(state, rules, unit, unit.movesLeft)) {
    const h = parseHexKey(key);
    if (node.cost > 0 && !checkBase(state, rules, unit, h) && checkPlace(state, rules, unit, h).ok && !isPeaceCity(state, unit.ownerId, h)) {
      result.push({ hex: h, cost: node.cost });
    }
  }
  return result;
}
