import { hexDistance, hexKey, parseHexKey, type HexKey } from "./hex";
import type { GameRules, GameState } from "./state";
import { supplyNetwork } from "./supply";
import { getUnitType } from "./units";

/**
 * Resources (design doc 10.3). Strategic resources let a player build certain
 * unit types, luxuries make every city more stable. A resource counts when its
 * tile lies next to an own city or inside the own supply network and is not
 * held by enemy units, so access depends on the transport network.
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
  /** Hexes around an own city whose resources always count. */
  readonly cityRadius: number;
  /** Stability per distinct luxury a player has. */
  readonly luxuryStabilityBonus: number;
};

export function getResource(rules: GameRules, id: string): ResourceType | undefined {
  return rules.resources.resources.find((r) => r.id === id);
}

/** Resource ids a player can use right now. */
export function accessibleResources(state: GameState, rules: GameRules, playerId: string): Set<string> {
  const entries = Object.entries(state.map.resources);
  if (entries.length === 0) return new Set();
  const enemy = new Set(Object.values(state.units).filter((u) => u.ownerId !== playerId).map((u) => hexKey(u.hex)));
  const cities = Object.values(state.cities).filter((c) => c.ownerId === playerId);
  let network: ReadonlyMap<HexKey, number> | null = null;
  const result = new Set<string>();
  for (const [key, resourceId] of entries) {
    if (result.has(resourceId) || enemy.has(key)) continue;
    const h = parseHexKey(key);
    const nearCity = cities.some((c) => hexDistance(c.hex, h) <= rules.resources.cityRadius);
    if (nearCity || (network ??= supplyNetwork(state, rules, playerId)).has(key)) result.add(resourceId);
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
