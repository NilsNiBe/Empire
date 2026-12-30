import { productionCost, type City } from "./cities";
import { buildingBonus, buildingUpkeep } from "./buildings";
import { effectTotal } from "./effects";
import { hexDistance } from "./hex";
import { neededPopulation } from "./population";
import { cityStability } from "./stability";
import type { GameRules, GameState } from "./state";

/**
 * Treasury and administration (design doc 10.1, phase 3). Cities earn gold;
 * each city costs administration that grows with its distance to the nearest
 * administrative center (the capital or a province seat). There is no hidden
 * waste of local production: every cost is a visible line in the budget.
 */

export type EconomyRules = {
  readonly startingGold: number;
  readonly cityIncome: number;
  /** Extra income of a capital. */
  readonly capitalIncome: number;
  readonly adminBaseCost: number;
  /** +1 administration cost per this many hexes to the nearest administrative center. */
  readonly adminDistanceStep: number;
  /** Upkeep of every province seat (the capital is free). */
  readonly provinceSeatUpkeep: number;
  /** Gold per missing production point when buying a unit. */
  readonly goldPerProductionPoint: number;
  /** Gold every refit of a unit costs on top of the difference in production (upgrade.ts). */
  readonly upgradeBaseGold: number;
  /** Technology needed to lay railways. */
  readonly railTechnology: string;
  /** Gold per movement-cost point of a new railway segment (infrastructure.ts). */
  readonly railGoldPerMoveCost: number;
  readonly railSegmentsPerTurn: number;
  /** Infrastructure projects a player may run at the same time. */
  readonly maxProjects: number;
};

export type CityBudget = {
  readonly cityId: string;
  readonly income: number;
  readonly admin: number;
  /** Distance to the nearest administrative center (0 for centers). */
  readonly centerDistance: number;
  readonly seatUpkeep: number;
  readonly buildingUpkeep: number;
  readonly net: number;
};

export type Budget = { readonly cities: readonly CityBudget[]; readonly net: number };

export type EconomyRejection =
  | { readonly ok: false; readonly reason: "unknown-city" | "not-your-city" | "nothing-to-buy" | "already-seat" | "capital-is-seat" }
  | { readonly ok: false; readonly reason: "city-too-small"; readonly needed: number }
  | { readonly ok: false; readonly reason: "not-enough-gold"; readonly cost: number; readonly gold: number };

export type GoldChangedEvent = { readonly type: "budget"; readonly playerId: string; readonly net: number; readonly gold: number };

export function treasury(state: GameState, playerId: string): number {
  return state.treasury[playerId] ?? 0;
}

function isCenter(city: City): boolean {
  return city.capital || city.provinceSeat;
}

/** Income and costs of every city of a player, per turn. */
export function playerBudget(state: GameState, rules: GameRules, playerId: string): Budget {
  const own = Object.values(state.cities)
    .filter((c) => c.ownerId === playerId)
    .sort((a, b) => a.id.localeCompare(b.id));
  const centers = own.filter(isCenter);
  const e = rules.economy;
  const incomeBonus = effectTotal(state, rules, playerId, "cityIncome");
  const step = e.adminDistanceStep + effectTotal(state, rules, playerId, "adminStep");
  const cities = own.map((city) => {
    const centerDistance = centers.length === 0 ? 0 : Math.min(...centers.map((c) => hexDistance(c.hex, city.hex)));
    const gross = e.cityIncome + (city.capital ? e.capitalIncome : 0) + incomeBonus + buildingBonus(rules, city, "income");
    // Protest and crisis stop a city's income (design doc 10.5).
    const income = Math.floor((gross * cityStability(state, rules, city).level.incomePercent) / 100);
    const admin = e.adminBaseCost + Math.floor(centerDistance / step);
    const seatUpkeep = city.provinceSeat && !city.capital ? e.provinceSeatUpkeep : 0;
    const upkeep = buildingUpkeep(rules, city);
    return { cityId: city.id, income, admin, centerDistance, seatUpkeep, buildingUpkeep: upkeep, net: income - admin - seatUpkeep - upkeep };
  });
  return { cities, net: cities.reduce((sum, c) => sum + c.net, 0) };
}

/** Gold at the start of a player's turn. */
export function collectIncome(state: GameState, rules: GameRules, playerId: string): { state: GameState; events: GoldChangedEvent[] } {
  const net = playerBudget(state, rules, playerId).net;
  const gold = treasury(state, playerId) + net;
  return { state: { ...state, treasury: { ...state.treasury, [playerId]: gold } }, events: [{ type: "budget", playerId, net, gold }] };
}

/** Gold needed to finish the unit a city is building now. */
export function buyCost(rules: GameRules, city: City): number {
  if (!city.producing) return 0;
  const missing = Math.max(0, productionCost(rules, city.producing) - city.progress);
  return missing * rules.economy.goldPerProductionPoint;
}

export function checkBuy(state: GameState, rules: GameRules, cityId: string): EconomyRejection | null {
  const city = state.cities[cityId];
  if (!city) return { ok: false, reason: "unknown-city" };
  if (city.ownerId !== state.currentPlayerId) return { ok: false, reason: "not-your-city" };
  const cost = buyCost(rules, city);
  if (!city.producing || cost === 0) return { ok: false, reason: "nothing-to-buy" };
  const needed = neededPopulation(rules, city.producing);
  if (city.population < needed) return { ok: false, reason: "city-too-small", needed };
  const gold = treasury(state, city.ownerId);
  if (cost > gold) return { ok: false, reason: "not-enough-gold", cost, gold };
  return null;
}

/** Pays for the rest of the unit; it appears at the start of the owner's next turn like any finished unit. */
export function buy(state: GameState, rules: GameRules, cityId: string): GameState {
  const city = state.cities[cityId]!;
  const cost = buyCost(rules, city);
  const progress = productionCost(rules, city.producing!);
  return {
    ...state,
    cities: { ...state.cities, [cityId]: { ...city, progress } },
    treasury: { ...state.treasury, [city.ownerId]: treasury(state, city.ownerId) - cost },
  };
}

export function checkProvinceSeat(state: GameState, cityId: string, seat: boolean): EconomyRejection | null {
  const city = state.cities[cityId];
  if (!city) return { ok: false, reason: "unknown-city" };
  if (city.ownerId !== state.currentPlayerId) return { ok: false, reason: "not-your-city" };
  if (city.capital) return { ok: false, reason: "capital-is-seat" };
  if (seat && city.provinceSeat) return { ok: false, reason: "already-seat" };
  return null;
}

export function setProvinceSeat(state: GameState, cityId: string, seat: boolean): GameState {
  const city = state.cities[cityId]!;
  return { ...state, cities: { ...state.cities, [cityId]: { ...city, provinceSeat: seat } } };
}
