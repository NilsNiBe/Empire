import { cityAt } from "./cities";
import { isUnitForCivilization } from "./civics";
import { treasury } from "./economy";
import { missingResources } from "./resources";
import { canFit, type GameRules, type GameState } from "./state";
import { knowsTech, requiredTech } from "./technology";
import { ashore } from "./transport";
import { getUnitType, type Unit, type UnitType } from "./units";

/**
 * Units through the ages: many types have a successor (`upgradesTo`). Once a
 * player can build one of the successors, the old type is obsolete: cities
 * build the new one instead, and units in own cities can be refitted for gold.
 */

export type UnitUpgradedEvent = {
  readonly type: "unitUpgraded";
  readonly unitId: string;
  readonly ownerId: string;
  readonly fromTypeId: string;
  readonly toTypeId: string;
  readonly gold: number;
};

export type UpgradeRejection =
  | { readonly ok: false; readonly reason: "unknown-unit" | "not-your-unit" | "no-upgrade" | "upgrade-in-city" }
  | { readonly ok: false; readonly reason: "not-enough-moves"; readonly needed: number; readonly movesLeft: number }
  | { readonly ok: false; readonly reason: "no-space"; readonly needed: number; readonly free: number }
  | { readonly ok: false; readonly reason: "not-enough-gold"; readonly cost: number; readonly gold: number };

/** The most modern successor of a unit type the player has the technology and the resources for, or null. */
export function successorOf(state: GameState, rules: GameRules, playerId: string, typeId: string): UnitType | null {
  let latest: UnitType | null = null;
  const seen = new Set([typeId]);
  for (let next = getUnitType(rules.units, typeId).upgradesTo; next !== undefined && !seen.has(next); ) {
    seen.add(next);
    const type = getUnitType(rules.units, next);
    const tech = requiredTech(rules, next);
    const known = tech === null || knowsTech(state, playerId, tech.id);
    if (known && isUnitForCivilization(state, playerId, type.uniqueTo) && missingResources(state, rules, playerId, next).length === 0) latest = type;
    next = type.upgradesTo;
  }
  return latest;
}

/** Gold for turning a unit into `to`: the difference in production, and a little for the refit itself. */
export function upgradeCost(rules: GameRules, from: UnitType, to: UnitType): number {
  return rules.economy.upgradeBaseGold + Math.max(0, to.productionCost - from.productionCost) * rules.economy.goldPerProductionPoint;
}

export function checkUpgrade(state: GameState, rules: GameRules, unitId: string): UpgradeRejection | null {
  const unit = state.units[unitId];
  if (!unit) return { ok: false, reason: "unknown-unit" };
  if (unit.ownerId !== state.currentPlayerId) return { ok: false, reason: "not-your-unit" };
  const to = successorOf(state, rules, unit.ownerId, unit.typeId);
  if (!to) return { ok: false, reason: "no-upgrade" };
  if (cityAt(state, unit.hex)?.ownerId !== unit.ownerId) return { ok: false, reason: "upgrade-in-city" };
  if (unit.movesLeft < 1) return { ok: false, reason: "not-enough-moves", needed: 1, movesLeft: unit.movesLeft };
  const fit = canFit(state, rules, to.id, unit.ownerId, unit.hex, unit.id);
  if (!fit.ok) return { ok: false, reason: "no-space", ...(fit.reason === "no-space" ? { needed: fit.needed, free: fit.free } : { needed: to.spaceCost, free: 0 }) };
  const cost = upgradeCost(rules, getUnitType(rules.units, unit.typeId), to);
  const gold = treasury(state, unit.ownerId);
  return cost > gold ? { ok: false, reason: "not-enough-gold", cost, gold } : null;
}

/** Refits the unit (call checkUpgrade first): it keeps its experience and its share of hit points, its turn is over. */
export function upgradeUnit(state: GameState, rules: GameRules, unitId: string): { readonly state: GameState; readonly events: readonly UnitUpgradedEvent[] } {
  const unit = state.units[unitId]!;
  const from = getUnitType(rules.units, unit.typeId);
  const to = successorOf(state, rules, unit.ownerId, unit.typeId)!;
  const gold = upgradeCost(rules, from, to);
  // The new unit may be too large for the ship it was waiting on.
  const refitted: Unit = { ...ashore(unit), typeId: to.id, currentHp: Math.max(1, Math.round((unit.currentHp / from.maxHp) * to.maxHp)), movesLeft: 0 };
  return {
    state: {
      ...state,
      units: { ...state.units, [unitId]: refitted },
      treasury: { ...state.treasury, [unit.ownerId]: treasury(state, unit.ownerId) - gold },
    },
    events: [{ type: "unitUpgraded", unitId, ownerId: unit.ownerId, fromTypeId: from.id, toTypeId: to.id, gold }],
  };
}

/** Cities that build an outdated unit go on with its successor; the work done so far counts. */
export function modernizeProduction(state: GameState, rules: GameRules, playerId: string): GameState {
  let cities = state.cities;
  for (const city of Object.values(state.cities)) {
    if (city.ownerId !== playerId || !city.producing || !rules.units.unitTypes.some((t) => t.id === city.producing)) continue;
    const next = successorOf(state, rules, playerId, city.producing);
    if (next) cities = { ...cities, [city.id]: { ...city, producing: next.id } };
  }
  return cities === state.cities ? state : { ...state, cities };
}
