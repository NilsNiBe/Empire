import { hexKey, parseHexKey, type HexKey } from "./hex";
import type { GameRules, GameState } from "./state";
import { supplyNetwork } from "./supply";
import { landOwner } from "./territory";
import { getUnitType } from "./units";

/**
 * Resources (design doc 10.3). Strategic resources let a player build certain
 * unit types, luxuries make every city more stable. A resource counts inside
 * the own borders (territory.ts), and on land nobody owns when the own supply
 * network reaches it; in both cases only while no enemy unit stands on it.
 */

export type ResourceType = {
  readonly id: string;
  readonly name: string;
  /** "strategic" (needed for units) or "luxury" (adds stability). */
  readonly kind: string;
  /** Display color for clients. */
  readonly color: string;
};

export type ResourceRules = {
  readonly resources: readonly ResourceType[];

  /** Stability per distinct luxury a player has. */
  readonly luxuryStabilityBonus: number;
};

export function getResource(rules: GameRules, id: string): ResourceType | undefined {
  return rules.resources.resources.find((r) => r.id === id);
}

const accessCache = new WeakMap<GameState, { readonly rules: GameRules; readonly byPlayer: Map<string, ReadonlySet<string>> }>();

/** Resource ids a player can use right now; remembered per state, as every unit type a city could build asks for it. */
export function accessibleResources(state: GameState, rules: GameRules, playerId: string): ReadonlySet<string> {
  let cache = accessCache.get(state);
  if (!cache || cache.rules !== rules) accessCache.set(state, (cache = { rules, byPlayer: new Map() }));
  let access = cache.byPlayer.get(playerId);
  if (!access) cache.byPlayer.set(playerId, (access = findResources(state, rules, playerId)));
  return access;
}

function findResources(state: GameState, rules: GameRules, playerId: string): ReadonlySet<string> {
  const entries = Object.entries(state.map.resources);
  if (entries.length === 0) return new Set();
  const enemy = new Set(Object.values(state.units).filter((u) => u.ownerId !== playerId).map((u) => hexKey(u.hex)));
  let network: ReadonlyMap<HexKey, number> | null = null;
  const result = new Set<string>();
  for (const [key, resourceId] of entries) {
    if (result.has(resourceId) || enemy.has(key)) continue;
    const owner = landOwner(state, rules, parseHexKey(key));
    if (owner !== null && owner !== playerId) continue;
    if (owner === playerId || (network ??= supplyNetwork(state, rules, playerId)).has(key)) result.add(resourceId);
  }
  return result;
}

/** Required resources of a unit type the player lacks. */
export function missingResources(state: GameState, rules: GameRules, playerId: string, unitTypeId: string): string[] {
  const required = getUnitType(rules.units, unitTypeId).requiresResources ?? [];
  if (required.length === 0) return [];
  const available = accessibleResources(state, rules, playerId);
  return required.filter((r) => !available.has(r));
}

/** Distinct luxuries a player has, for the stability bonus. */
export function luxuryCount(state: GameState, rules: GameRules, playerId: string): number {
  return [...accessibleResources(state, rules, playerId)].filter((id) => getResource(rules, id)?.kind === "luxury").length;
}
