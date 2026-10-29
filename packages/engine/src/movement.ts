import { hexEquals, hexKey, hexNeighbors, parseHexKey, type Hex, type HexKey } from "./hex";
import { getTile, hasRiverBetween } from "./map";
import { canFit, unitsAt, type GameRules, type GameState } from "./state";
import type { Unit } from "./units";

/**
 * Movement rules (design doc 3.4 and 5.1):
 * - Entering a hex costs its terrain moveCost, plus riverCrossingExtraCost when crossing a river.
 * - A path may never cost more than the unit's movesLeft (strict rule).
 * - Friendly hexes may be passed through even when full; enemy hexes block.
 * - The destination must have room for the unit (canFit).
 * - Adjacent enemies have no effect (no zones of control).
 */

export type MovePlan =
  | { readonly ok: true; readonly path: readonly Hex[]; readonly cost: number }
  | { readonly ok: false; readonly reason: "unknown-unit" | "off-map" | "same-hex" | "unreachable" }
  | { readonly ok: false; readonly reason: "too-far"; readonly cost: number; readonly movesLeft: number }
  | { readonly ok: false; readonly reason: "enemy-occupied"; readonly occupantOwnerId: string }
  | { readonly ok: false; readonly reason: "no-space"; readonly needed: number; readonly free: number };

/** Cost to step from `from` into the adjacent hex `to`, or null if `to` is off the map. */
export function stepCost(state: GameState, rules: GameRules, from: Hex, to: Hex): number | null {
  const tile = getTile(state.map, to);
  if (!tile) return null;
  const terrain = rules.terrain.terrains.find((t) => t.id === tile.terrainId);
  if (!terrain) return null;
  const river = hasRiverBetween(state.map, from, to) ? rules.terrain.riverCrossingExtraCost : 0;
  return terrain.moveCost + river;
}

type PathNode = { readonly cost: number; readonly prev: HexKey | null };

/**
 * Cheapest paths from the unit's hex to every hex it can pass through,
 * up to `budget` movement points (Dijkstra; ties resolved in direction order).
 */
function findPaths(state: GameState, rules: GameRules, unit: Unit, budget: number): Map<HexKey, PathNode> {
  const nodes = new Map<HexKey, PathNode>([[hexKey(unit.hex), { cost: 0, prev: null }]]);
  const done = new Set<HexKey>();
  const frontier: HexKey[] = [hexKey(unit.hex)];

  while (frontier.length > 0) {
    // Small maps: a linear scan is fast enough and keeps the order deterministic.
    let bestIndex = 0;
    for (let i = 1; i < frontier.length; i++) {
      if (nodes.get(frontier[i]!)!.cost < nodes.get(frontier[bestIndex]!)!.cost) bestIndex = i;
    }
    const key = frontier.splice(bestIndex, 1)[0]!;
    if (done.has(key)) continue;
    done.add(key);
    const current = parseHexKey(key);
    const currentCost = nodes.get(key)!.cost;

    for (const next of hexNeighbors(current)) {
      const step = stepCost(state, rules, current, next);
      if (step === null) continue;
      if (unitsAt(state, next).some((u) => u.ownerId !== unit.ownerId)) continue;
      const cost = currentCost + step;
      if (cost > budget) continue;
      const nextKey = hexKey(next);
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

/** Checks a move and returns the cheapest path, or the reason it is not allowed. */
export function planMove(state: GameState, rules: GameRules, unitId: string, to: Hex): MovePlan {
  const unit = state.units[unitId];
  if (!unit) return { ok: false, reason: "unknown-unit" };
  if (!getTile(state.map, to)) return { ok: false, reason: "off-map" };
  if (hexEquals(unit.hex, to)) return { ok: false, reason: "same-hex" };

  const fit = canFit(state, rules, unit.typeId, unit.ownerId, to);
  if (!fit.ok) {
    // off-map was handled above, so only enemy-occupied and no-space remain.
    return fit.reason === "off-map" ? { ok: false, reason: "off-map" } : fit;
  }

  const nodes = findPaths(state, rules, unit, Infinity);
  const target = nodes.get(hexKey(to));
  if (!target) return { ok: false, reason: "unreachable" };
  if (target.cost > unit.movesLeft) {
    return { ok: false, reason: "too-far", cost: target.cost, movesLeft: unit.movesLeft };
  }
  return { ok: true, path: buildPath(nodes, hexKey(to)), cost: target.cost };
}

/** All hexes the unit can end its move on this turn, with their cost. */
export function moveTargets(state: GameState, rules: GameRules, unitId: string): { hex: Hex; cost: number }[] {
  const unit = state.units[unitId];
  if (!unit) return [];
  const result: { hex: Hex; cost: number }[] = [];
  for (const [key, node] of findPaths(state, rules, unit, unit.movesLeft)) {
    const h = parseHexKey(key);
    if (node.cost > 0 && canFit(state, rules, unit.typeId, unit.ownerId, h).ok) result.push({ hex: h, cost: node.cost });
  }
  return result;
}
