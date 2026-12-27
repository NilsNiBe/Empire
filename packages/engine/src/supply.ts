import { atWar } from "./diplomacy";
import { isWater } from "./domain";
import { effectTotal } from "./effects";
import { hexKey, parseHexKey, type Hex, type HexKey } from "./hex";
import { stepsFrom } from "./movement";
import { citiesLinkedToCapital, railNetwork } from "./rail";
import type { GameRules, GameState } from "./state";
import { getUnitType, type Unit } from "./units";

/**
 * Supply (design doc 8). Cities are sources with a pool of supply points per
 * round; depots built by pioneers extend the network but add nothing to the
 * pool. The own railway carries supply over any distance, so every hex of it is
 * a source as well. From there supply travels along terrain path costs and is blocked only by hexes
 * actually held by enemy units, not by mere adjacency. Units closest to the
 * network are served first; the share a unit receives sets its status. Status
 * and healing are updated at the end of every full round (design doc 8.5).
 */

export type SupplyStatus = "full" | "limited" | "none";

export type SupplyRules = {
  readonly citySupply: number;
  /** Extra supply of a capital. */
  readonly capitalSupply: number;
  /** Extra supply of every city joined to the capital by rail. */
  readonly railLinkSupply: number;
  /** Path cost (as for movement) supply reaches from a city, connected depot or own railway. */
  readonly supplyRange: number;
  /** Receiving at least this share (but not all) means "limited", less means "none". */
  readonly limitedFromPercent: number;
  readonly effects: Readonly<Record<SupplyStatus, { readonly attackPercent: number; readonly defensePercent: number }>>;
  /** HP regained per round by fully supplied units; more in own cities. */
  readonly healPerRound: number;
  readonly cityHealPerRound: number;
};

export type DepotRejection =
  | { readonly ok: false; readonly reason: "unknown-unit" | "not-your-unit" | "cannot-build-depot" | "depot-exists" | "already-city" | "on-water" }
  | { readonly ok: false; readonly reason: "not-enough-moves"; readonly needed: number; readonly movesLeft: number };

export type DepotEvent =
  | { readonly type: "depotBuilt"; readonly hex: Hex; readonly ownerId: string; readonly unitId: string }
  | { readonly type: "depotDestroyed"; readonly hex: Hex; readonly ownerId: string };

/** Supply of one unit for the coming round. */
export type UnitSupply = {
  readonly need: number;
  readonly received: number;
  /** Path cost to the network, or null when cut off / out of range. */
  readonly distance: number | null;
  readonly status: SupplyStatus;
};

export type SupplyReport = {
  /** Supply points the player's cities provide per round. */
  readonly pool: number;
  /** Supply points all units of the player need. */
  readonly demand: number;
  readonly units: Readonly<Record<string, UnitSupply>>;
  /** Hexes reached by the network with their path cost. */
  readonly network: ReadonlyMap<HexKey, number>;
};

/** Cheapest supply path cost from any of `sources` (Dijkstra), avoiding hexes with enemy units. */
function spread(state: GameState, rules: GameRules, playerId: string, sources: readonly Hex[]): Map<HexKey, number> {
  const cost = new Map<HexKey, number>(sources.map((h) => [hexKey(h), 0]));
  const frontier = [...cost.keys()];
  const done = new Set<HexKey>();
  const blocked = new Set(Object.values(state.units).filter((u) => u.ownerId !== playerId).map((u) => hexKey(u.hex)));
  const range = rules.supply.supplyRange + effectTotal(state, rules, playerId, "supplyRange");
  while (frontier.length > 0) {
    let best = 0;
    for (let i = 1; i < frontier.length; i++) if (cost.get(frontier[i]!)! < cost.get(frontier[best]!)!) best = i;
    const key = frontier.splice(best, 1)[0]!;
    if (done.has(key)) continue;
    done.add(key);
    for (const { key: nextKey, cost: step } of stepsFrom(state, rules, key, "supply")) {
      if (blocked.has(nextKey)) continue;
      const total = cost.get(key)! + step;
      if (total > range) continue;
      if (total < (cost.get(nextKey) ?? Infinity)) {
        cost.set(nextKey, total);
        frontier.push(nextKey);
      }
    }
  }
  return cost;
}

const networkCache = new WeakMap<GameState, { readonly rules: GameRules; readonly byPlayer: Map<string, ReadonlyMap<HexKey, number>> }>();

/**
 * The player's supply network: own cities, their railway, and every depot linked to them, directly
 * or through other depots. States never change, so the result is remembered per state (many rules ask for it).
 */
export function supplyNetwork(state: GameState, rules: GameRules, playerId: string): ReadonlyMap<HexKey, number> {
  let cache = networkCache.get(state);
  if (!cache || cache.rules !== rules) {
    cache = { rules, byPlayer: new Map() };
    networkCache.set(state, cache);
  }
  let network = cache.byPlayer.get(playerId);
  if (!network) {
    network = computeNetwork(state, rules, playerId);
    cache.byPlayer.set(playerId, network);
  }
  return network;
}

function computeNetwork(state: GameState, rules: GameRules, playerId: string): ReadonlyMap<HexKey, number> {
  const cities = Object.values(state.cities).filter((c) => c.ownerId === playerId);
  const nodes: Hex[] = [...cities.map((c) => c.hex), ...[...railNetwork(state, playerId)].map(parseHexKey)];
  const depots = Object.entries(state.depots)
    .filter(([, owner]) => owner === playerId)
    .map(([key]) => key);
  const linked = new Set<HexKey>();
  for (;;) {
    const reach = spread(state, rules, playerId, nodes);
    const fresh = depots.filter((key) => !linked.has(key) && reach.has(key));
    if (fresh.length === 0) return reach;
    for (const key of fresh) {
      linked.add(key);
      nodes.push(parseHexKey(key));
    }
  }
}

export function supplyPool(state: GameState, rules: GameRules, playerId: string): number {
  return Object.values(state.cities)
    .filter((c) => c.ownerId === playerId)
    .reduce(
      (sum, c) => sum + rules.supply.citySupply + (c.capital ? rules.supply.capitalSupply : 0),
      citiesLinkedToCapital(state, playerId).length * rules.supply.railLinkSupply,
    );
}

function statusFor(rules: GameRules, need: number, received: number): SupplyStatus {
  if (received >= need) return "full";
  return (100 * received) / need >= rules.supply.limitedFromPercent ? "limited" : "none";
}

/** Supply points all units of a player need per round. */
export function supplyDemand(state: GameState, rules: GameRules, playerId: string): number {
  return Object.values(state.units)
    .filter((u) => u.ownerId === playerId)
    .reduce((sum, u) => sum + getUnitType(rules.units, u.typeId).supplyCost, 0);
}

/** Who gets how much supply if the round ended now. */
export function supplyReport(state: GameState, rules: GameRules, playerId: string): SupplyReport {
  const network = supplyNetwork(state, rules, playerId);
  const units = Object.values(state.units)
    .filter((u) => u.ownerId === playerId)
    .map((u) => ({ unit: u, distance: network.get(hexKey(u.hex)) ?? null }))
    .sort((a, b) => (a.distance ?? Infinity) - (b.distance ?? Infinity) || unitNumber(a.unit) - unitNumber(b.unit));
  const pool = supplyPool(state, rules, playerId);
  let left = pool;
  let demand = 0;
  const result: Record<string, UnitSupply> = {};
  for (const { unit, distance } of units) {
    const need = getUnitType(rules.units, unit.typeId).supplyCost;
    demand += need;
    const received = distance === null ? 0 : Math.min(need, left);
    left -= received;
    result[unit.id] = { need, received, distance, status: statusFor(rules, need, received) };
  }
  return { pool, demand, units: result, network };
}

/** End of a full round: new supply status for every unit, and healing for fully supplied ones. */
export function applySupply(state: GameState, rules: GameRules): GameState {
  const units: Record<string, Unit> = { ...state.units };
  for (const player of state.players) {
    const report = supplyReport(state, rules, player.id);
    for (const [unitId, supply] of Object.entries(report.units)) {
      const unit = units[unitId]!;
      const maxHp = getUnitType(rules.units, unit.typeId).maxHp;
      const inOwnCity = Object.values(state.cities).some((c) => c.ownerId === unit.ownerId && hexKey(c.hex) === hexKey(unit.hex));
      const heal =
        supply.status === "full"
          ? Math.max(0, (inOwnCity ? rules.supply.cityHealPerRound : rules.supply.healPerRound) + effectTotal(state, rules, player.id, "healing"))
          : 0;
      units[unitId] = { ...unit, supply: supply.status, currentHp: Math.min(maxHp, unit.currentHp + heal) };
    }
  }
  return { ...state, units };
}

export function checkBuildDepot(state: GameState, rules: GameRules, unitId: string): DepotRejection | null {
  const unit = state.units[unitId];
  if (!unit) return { ok: false, reason: "unknown-unit" };
  if (unit.ownerId !== state.currentPlayerId) return { ok: false, reason: "not-your-unit" };
  if (!getUnitType(rules.units, unit.typeId).canBuildDepot) return { ok: false, reason: "cannot-build-depot" };
  if (unit.movesLeft < 1) return { ok: false, reason: "not-enough-moves", needed: 1, movesLeft: unit.movesLeft };
  if (isWater(state, rules, unit.hex)) return { ok: false, reason: "on-water" };
  if (state.depots[hexKey(unit.hex)]) return { ok: false, reason: "depot-exists" };
  if (Object.values(state.cities).some((c) => hexKey(c.hex) === hexKey(unit.hex))) return { ok: false, reason: "already-city" };
  return null;
}

export function buildDepot(state: GameState, unitId: string): { state: GameState; events: DepotEvent[] } {
  const unit = state.units[unitId]!;
  return {
    state: {
      ...state,
      depots: { ...state.depots, [hexKey(unit.hex)]: unit.ownerId },
      units: { ...state.units, [unitId]: { ...unit, movesLeft: 0, holding: false } },
    },
    events: [{ type: "depotBuilt", hex: unit.hex, ownerId: unit.ownerId, unitId }],
  };
}

/** An enemy unit ending its move on a depot destroys it. */
export function destroyDepot(state: GameState, playerId: string, h: Hex): { state: GameState; events: DepotEvent[] } {
  const owner = state.depots[hexKey(h)];
  if (!owner || !atWar(state, owner, playerId)) return { state, events: [] };
  const depots = { ...state.depots };
  delete depots[hexKey(h)];
  return { state: { ...state, depots }, events: [{ type: "depotDestroyed", hex: h, ownerId: owner }] };
}

function unitNumber(unit: Unit): number {
  return Number(unit.id.slice(1));
}
