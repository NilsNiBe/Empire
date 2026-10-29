import { treasury } from "./economy";
import { hexKey, hexNeighbors, parseHexKey, type Hex, type HexKey } from "./hex";
import { edgeKey } from "./map";
import { stepCost } from "./movement";
import type { GameRules, GameState } from "./state";

/**
 * Infrastructure projects (design doc 10.2): instead of moving workers around,
 * the player orders a railway between two own cities. The game picks the route
 * (existing track is reused), prices every new segment by terrain and lays a few
 * segments per turn while the treasury can pay for them.
 */

export type RailProject = {
  readonly id: string;
  readonly ownerId: string;
  readonly fromCityId: string;
  readonly toCityId: string;
  /** Route including both cities. */
  readonly path: readonly Hex[];
};

export type ProjectPlan = {
  readonly path: readonly Hex[];
  /** Segments of the route that still need track. */
  readonly newSegments: number;
  readonly goldCost: number;
  readonly turns: number;
};

export type ProjectRejection =
  | { readonly ok: false; readonly reason: "unknown-city" | "not-your-city" | "same-city" | "no-route" | "already-connected" }
  | { readonly ok: false; readonly reason: "too-many-projects"; readonly max: number }
  | { readonly ok: false; readonly reason: "unknown-project" };

export type ProjectEvent =
  | { readonly type: "railBuilt"; readonly projectId: string; readonly segments: number; readonly gold: number }
  | { readonly type: "projectStalled"; readonly projectId: string; readonly cause: "no-gold" | "enemy-on-route" }
  | { readonly type: "projectCompleted"; readonly projectId: string }
  | { readonly type: "projectCancelled"; readonly projectId: string };

/** Gold to lay track from `a` into the adjacent hex `b`; rough terrain and river bridges cost more. */
export function segmentCost(state: GameState, rules: GameRules, a: Hex, b: Hex): number {
  return (stepCost(state, rules, a, b) ?? 0) * rules.economy.railGoldPerMoveCost;
}

function hasTrack(state: GameState, a: Hex, b: Hex): boolean {
  return state.map.railEdges[edgeKey(a, b)] === true;
}

/** Cheapest route by building cost (existing track is free), avoiding hexes held by enemy units. */
function findRoute(state: GameState, rules: GameRules, playerId: string, from: Hex, to: Hex): Hex[] | null {
  const enemy = new Set(Object.values(state.units).filter((u) => u.ownerId !== playerId).map((u) => hexKey(u.hex)));
  const cost = new Map<HexKey, number>([[hexKey(from), 0]]);
  const prev = new Map<HexKey, HexKey>();
  const frontier = [hexKey(from)];
  const done = new Set<HexKey>();
  while (frontier.length > 0) {
    let best = 0;
    for (let i = 1; i < frontier.length; i++) if (cost.get(frontier[i]!)! < cost.get(frontier[best]!)!) best = i;
    const key = frontier.splice(best, 1)[0]!;
    if (done.has(key)) continue;
    done.add(key);
    if (key === hexKey(to)) break;
    const here = parseHexKey(key);
    for (const next of hexNeighbors(here)) {
      const nextKey = hexKey(next);
      if (enemy.has(nextKey) || stepCost(state, rules, here, next) === null) continue;
      const total = cost.get(key)! + (hasTrack(state, here, next) ? 0 : segmentCost(state, rules, here, next));
      if (total < (cost.get(nextKey) ?? Infinity)) {
        cost.set(nextKey, total);
        prev.set(nextKey, key);
        frontier.push(nextKey);
      }
    }
  }
  if (!cost.has(hexKey(to))) return null;
  const path: Hex[] = [];
  for (let key: HexKey | undefined = hexKey(to); key !== undefined; key = prev.get(key)) path.push(parseHexKey(key));
  return path.reverse();
}

function missingSegments(state: GameState, path: readonly Hex[]): [Hex, Hex][] {
  const missing: [Hex, Hex][] = [];
  for (let i = 1; i < path.length; i++) if (!hasTrack(state, path[i - 1]!, path[i]!)) missing.push([path[i - 1]!, path[i]!]);
  return missing;
}

export function planRailProject(
  state: GameState,
  rules: GameRules,
  fromCityId: string,
  toCityId: string,
): ProjectPlan | ProjectRejection {
  const from = state.cities[fromCityId];
  const to = state.cities[toCityId];
  if (!from || !to) return { ok: false, reason: "unknown-city" };
  const playerId = state.currentPlayerId;
  if (from.ownerId !== playerId || to.ownerId !== playerId) return { ok: false, reason: "not-your-city" };
  if (fromCityId === toCityId) return { ok: false, reason: "same-city" };
  const path = findRoute(state, rules, playerId, from.hex, to.hex);
  if (!path) return { ok: false, reason: "no-route" };
  const missing = missingSegments(state, path);
  if (missing.length === 0) return { ok: false, reason: "already-connected" };
  const goldCost = missing.reduce((sum, [a, b]) => sum + segmentCost(state, rules, a, b), 0);
  return { path, newSegments: missing.length, goldCost, turns: Math.ceil(missing.length / rules.economy.railSegmentsPerTurn) };
}

export function startRailProject(
  state: GameState,
  rules: GameRules,
  fromCityId: string,
  toCityId: string,
): { state: GameState } | ProjectRejection {
  const plan = planRailProject(state, rules, fromCityId, toCityId);
  if ("reason" in plan) return plan;
  const own = Object.values(state.projects).filter((p) => p.ownerId === state.currentPlayerId);
  if (own.length >= rules.economy.maxProjects) return { ok: false, reason: "too-many-projects", max: rules.economy.maxProjects };
  const id = `p${state.nextProjectId}`;
  const project: RailProject = { id, ownerId: state.currentPlayerId, fromCityId, toCityId, path: plan.path };
  return { state: { ...state, projects: { ...state.projects, [id]: project }, nextProjectId: state.nextProjectId + 1 } };
}

export function cancelProject(state: GameState, projectId: string): { state: GameState } | ProjectRejection {
  const project = state.projects[projectId];
  if (!project || project.ownerId !== state.currentPlayerId) return { ok: false, reason: "unknown-project" };
  const projects = { ...state.projects };
  delete projects[projectId];
  return { state: { ...state, projects } };
}

/**
 * At the start of the owner's turn every project lays up to railSegmentsPerTurn
 * segments in route order, paying each from the treasury. It stalls (and waits)
 * when gold runs out or an enemy unit stands on the next hex.
 */
export function runProjects(state: GameState, rules: GameRules, playerId: string): { state: GameState; events: ProjectEvent[] } {
  let next = state;
  const events: ProjectEvent[] = [];
  const own = Object.values(state.projects)
    .filter((p) => p.ownerId === playerId)
    .sort((a, b) => Number(a.id.slice(1)) - Number(b.id.slice(1)));
  for (const project of own) {
    // A project to or from a lost city is dropped.
    if (next.cities[project.fromCityId]?.ownerId !== playerId || next.cities[project.toCityId]?.ownerId !== playerId) {
      const projects = { ...next.projects };
      delete projects[project.id];
      next = { ...next, projects };
      events.push({ type: "projectCancelled", projectId: project.id });
      continue;
    }
    let laid = 0;
    let spent = 0;
    let stalled: "no-gold" | "enemy-on-route" | null = null;
    const enemy = new Set(Object.values(next.units).filter((u) => u.ownerId !== playerId).map((u) => hexKey(u.hex)));
    for (const [a, b] of missingSegments(next, project.path)) {
      if (laid >= rules.economy.railSegmentsPerTurn) break;
      if (enemy.has(hexKey(b)) || enemy.has(hexKey(a))) {
        stalled = "enemy-on-route";
        break;
      }
      const cost = segmentCost(next, rules, a, b);
      if (cost > treasury(next, playerId)) {
        stalled = "no-gold";
        break;
      }
      next = {
        ...next,
        map: { ...next.map, railEdges: { ...next.map.railEdges, [edgeKey(a, b)]: true } },
        treasury: { ...next.treasury, [playerId]: treasury(next, playerId) - cost },
      };
      laid++;
      spent += cost;
    }
    if (laid > 0) events.push({ type: "railBuilt", projectId: project.id, segments: laid, gold: spent });
    if (stalled) events.push({ type: "projectStalled", projectId: project.id, cause: stalled });
    if (missingSegments(next, project.path).length === 0) {
      const projects = { ...next.projects };
      delete projects[project.id];
      next = { ...next, projects };
      events.push({ type: "projectCompleted", projectId: project.id });
    }
  }
  return { state: next, events };
}
