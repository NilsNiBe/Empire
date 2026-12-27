import type { City } from "./cities";
import { isCoastal } from "./domain";
import type { GameRules, GameState } from "./state";
import { knowsTech } from "./technology";

/**
 * Buildings: built once per city, they give that city a direction. Unlike
 * technologies and wonders (effects.ts) they only help the city they stand in,
 * and many grow with its citizens, so large cities are worth building up.
 */

export type BuildingEffectKind =
  | "food"
  | "production"
  | "income"
  | "research"
  | "culture"
  | "stability"
  /** Percent added to the defense of the owner's units in the city. */
  | "defense"
  /** Experience points of units built here. */
  | "experience";

export type BuildingEffect = {
  readonly kind: string;
  readonly amount: number;
  /** The amount counts once per this many citizens, rounded down; without it once. */
  readonly perCitizens?: number;
};

export type Building = {
  readonly id: string;
  readonly name: string;
  /** Production points. */
  readonly cost: number;
  /** Gold per turn. */
  readonly upkeep: number;
  /** Technology needed to build it. */
  readonly requires?: string;
  /** Can only stand in a city beside the sea. */
  readonly coastal?: boolean;
  /** Destroyed when the city is captured. */
  readonly lostOnCapture?: boolean;
  readonly effects: readonly BuildingEffect[];
};

export type BuildingRules = { readonly buildings: readonly Building[] };

export type BuildingBuiltEvent = { readonly type: "buildingBuilt"; readonly buildingId: string; readonly cityId: string };

export function getBuilding(rules: GameRules, id: string): Building | undefined {
  return rules.buildings.buildings.find((b) => b.id === id);
}

export function buildingsOf(rules: GameRules, city: City): Building[] {
  return rules.buildings.buildings.filter((b) => city.buildings.includes(b.id));
}

/** What `building` adds in a city of this size. */
export function buildingYield(building: Building, kind: BuildingEffectKind, population: number): number {
  return building.effects
    .filter((e) => e.kind === kind)
    .reduce((sum, e) => sum + e.amount * (e.perCitizens ? Math.floor(population / e.perCitizens) : 1), 0);
}

/** Everything the buildings of a city add of one kind. */
export function buildingBonus(rules: GameRules, city: City, kind: BuildingEffectKind): number {
  return buildingsOf(rules, city).reduce((sum, b) => sum + buildingYield(b, kind, city.population), 0);
}

export function buildingUpkeep(rules: GameRules, city: City): number {
  return buildingsOf(rules, city).reduce((sum, b) => sum + b.upkeep, 0);
}

/** Buildings the city's owner could start there now. */
export function availableBuildings(state: GameState, rules: GameRules, city: City): Building[] {
  return rules.buildings.buildings.filter(
    (b) => !city.buildings.includes(b.id) && (!b.requires || knowsTech(state, city.ownerId, b.requires)) && fitsPlace(state, rules, city, b),
  );
}

/** Harbors need the sea beside the city. */
export function fitsPlace(state: GameState, rules: GameRules, city: City, building: Building): boolean {
  return !building.coastal || isCoastal(state, rules, city.hex);
}

/** What is left standing after a conquest. */
export function buildingsAfterCapture(rules: GameRules, city: City): string[] {
  return city.buildings.filter((id) => !getBuilding(rules, id)?.lostOnCapture);
}

/** Returns a list of problems; empty when the building data is consistent. */
export function validateBuildingRules(rules: GameRules): string[] {
  const problems: string[] = [];
  const taken = new Set([...rules.units.unitTypes.map((t) => t.id), ...rules.wonders.wonders.map((w) => w.id)]);
  for (const b of rules.buildings.buildings) {
    if (!(b.cost > 0)) problems.push(`${b.id}: cost must be positive`);
    if (taken.has(b.id)) problems.push(`${b.id}: the id is already used by a unit type or wonder`);
    if (b.requires && !rules.technologies.technologies.some((t) => t.id === b.requires)) {
      problems.push(`${b.id}: unknown technology "${b.requires}"`);
    }
  }
  return problems;
}
