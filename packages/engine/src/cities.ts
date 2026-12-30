import { buildingBonus, buildingsAfterCapture, fitsPlace, getBuilding, type BuildingBuiltEvent } from "./buildings";
import { isWater } from "./domain";
import { effectTotal } from "./effects";
import { levelFor } from "./experience";
import { hexDistance, hexEquals, hexKey, hexToOffset, type Hex } from "./hex";
import { getTile } from "./map";
import { canFit, placeUnit, type GameRules, type GameState } from "./state";
import { cityFood, neededPopulation, populationCost, workedFields } from "./population";
import { missingResources } from "./resources";
import { cityStability } from "./stability";
import { civilizationOf, getWonder, type CivicsEvent } from "./civics";
import { atWar } from "./diplomacy";
import { canBuildUnit, knowsTech, requiredTech } from "./technology";
import { landOwner } from "./territory";
import { getUnitType, RuleError } from "./units";
import { successorOf } from "./upgrade";

/** Terrain id of city tiles; movement and defense of a city come from this terrain (design doc 3.2). */
export const CITY_TERRAIN_ID = "city";

/** Static city rules (packages/data/cities.json). */
export type CityRules = {
  /** Citizens of a newly founded city. */
  readonly foundedPopulation: number;
  /** Citizens of the cities a scenario starts with, unless it says otherwise. */
  readonly startPopulation: number;
  readonly capitalStartPopulation: number;
  readonly maxPopulation: number;
  /** Size a city needs to work the hexes 1, 2, ... away from it (territory.ts). */
  readonly fieldPopulation: readonly number[];
  /** Citizens a city loses when it is captured; one always stays. */
  readonly populationLostOnCapture: number;
  /** Food every city has without working any field. */
  readonly baseFood: number;
  readonly foodPerCitizen: number;
  /** Food for the next citizen: the base plus this much per citizen already there. */
  readonly growthBaseFood: number;
  readonly growthFoodPerCitizen: number;
  /** Production every city makes per turn, before terrain. */
  readonly baseProduction: number;
  /** Extra production of a capital. */
  readonly capitalProduction: number;
  /** Research every city adds to its owner per turn. */
  readonly baseResearch: number;
  readonly capitalResearch: number;
  /** Minimum hex distance between two cities when founding one. */
  readonly minCityDistance: number;
  /** Culture a city needs for each hex its border reaches out (territory.ts). */
  readonly borderCulture: readonly number[];
  /** On unexplored maps players know the land this far around their first cities and settlers. */
  readonly exploredAtStart: number;
  /** Hexes a city sees around itself. */
  readonly citySight: number;
  /** Names offered for new cities, in order; see suggestCityName. */
  readonly cityNames: readonly string[];
};

/** A city as part of the game state: its owner changes during play, so it lives here and not in the map. */
export type City = {
  readonly id: string;
  readonly name: string;
  readonly ownerId: string;
  readonly hex: Hex;
  /** A player's capital; capturing it will be the first victory condition (design doc 10.8). */
  readonly capital: boolean;
  /** Province seat: an administrative center besides the capital (economy.ts). */
  readonly provinceSeat: boolean;
  /** Player who founded the city (or held it at the start); separatists return it there. */
  readonly originalOwnerId: string;
  /** Loyalty to the current owner, 0..100 (stability.ts). */
  readonly loyalty: number;
  /** Accumulated culture; adds to stability. */
  readonly culture: number;
  /** Consecutive turns in crisis. */
  readonly crisisTurns: number;
  /** A governor picks production automatically after every finished unit (design doc 10.1). */
  readonly governor: boolean;
  /** Citizens; each works one hex near the city (population.ts). */
  readonly population: number;
  /** Food collected towards the next citizen. */
  readonly food: number;
  /** Ids of the buildings standing here (buildings.ts). */
  readonly buildings: readonly string[];
  /** Unit type, wonder or building being built, or null when idle. */
  readonly producing: string | null;
  /** Production points collected towards the current unit. */
  readonly progress: number;
};

/** A city as it starts: loyal to its owner, without culture and with nothing built yet. */
export function newCity(
  values: Pick<City, "id" | "name" | "ownerId" | "hex" | "capital" | "population"> & { readonly producing?: string | null },
): City {
  return {
    provinceSeat: false,
    originalOwnerId: values.ownerId,
    loyalty: 100,
    culture: 0,
    crisisTurns: 0,
    governor: false,
    food: 0,
    buildings: [],
    progress: 0,
    ...values,
    producing: values.producing ?? null,
  };
}

/** Citizens a city of a scenario starts with. */
export function startPopulation(rules: GameRules, capital: boolean): number {
  return capital ? rules.cities.capitalStartPopulation : rules.cities.startPopulation;
}

export type UnitProducedEvent = {
  readonly type: "unitProduced";
  readonly cityId: string;
  readonly unitId: string;
  readonly unitTypeId: string;
};

/** A finished unit waits because the city hex has no room, a resource is missing or the city is too small; nothing is lost. */
export type ProductionBlockedEvent =
  | {
      readonly type: "productionBlocked";
      readonly cause: "no-space";
      readonly cityId: string;
      readonly unitTypeId: string;
      readonly needed: number;
      readonly free: number;
    }
  | {
      readonly type: "productionBlocked";
      readonly cause: "resources";
      readonly cityId: string;
      readonly unitTypeId: string;
      readonly missing: readonly string[];
    }
  | {
      readonly type: "productionBlocked";
      readonly cause: "population";
      readonly cityId: string;
      readonly unitTypeId: string;
      /** Size the city needs, so that one citizen stays. */
      readonly needed: number;
    };

export type CityFoundedEvent = {
  readonly type: "cityFounded";
  readonly cityId: string;
  readonly name: string;
  readonly ownerId: string;
  /** The settlers unit, which is used up. */
  readonly unitId: string;
};

export type CityCapturedEvent = {
  readonly type: "cityCaptured";
  readonly cityId: string;
  /** The city was the previous owner's capital, which defeats them (see victory.ts). */
  readonly capital: boolean;
  readonly previousOwnerId: string;
  readonly newOwnerId: string;
};

/** A player in exile, e.g. with settlers only: the next city they get is their capital. */
export function hasNoCity(state: GameState, playerId: string): boolean {
  return !Object.values(state.cities).some((c) => c.ownerId === playerId);
}

export function cityAt(state: GameState, h: Hex): City | undefined {
  return Object.values(state.cities).find((c) => hexEquals(c.hex, h));
}

/** Adds a city, e.g. for scenario setup. Throws RuleError for invalid placements. */
export function addCity(state: GameState, rules: GameRules, city: City): GameState {
  if (state.cities[city.id]) throw new RuleError(`Duplicate city "${city.id}"`);
  if (city.producing !== null) productionCost(rules, city.producing);
  if (!state.players.some((p) => p.id === city.ownerId)) throw new RuleError(`Unknown player "${city.ownerId}"`);
  if (getTile(state.map, city.hex)?.terrainId !== CITY_TERRAIN_ID) {
    throw new RuleError(`City "${city.id}" at ${hexKey(city.hex)} is not on a city tile`);
  }
  if (cityAt(state, city.hex)) throw new RuleError(`Two cities at ${hexKey(city.hex)}`);
  if (!Number.isInteger(city.population) || city.population < 1 || city.population > rules.cities.maxPopulation) {
    throw new RuleError(`City "${city.id}" needs a population from 1 to ${rules.cities.maxPopulation}, got ${city.population}`);
  }
  if (city.capital && Object.values(state.cities).some((c) => c.capital && c.ownerId === city.ownerId)) {
    throw new RuleError(`Player "${city.ownerId}" already has a capital`);
  }
  return { ...state, cities: { ...state.cities, [city.id]: city } };
}

/** Every city tile of the map needs a city object, so the map and the city list cannot drift apart. */
export function checkCityTiles(state: GameState): void {
  for (const tile of state.map.tiles) {
    if (tile.terrainId === CITY_TERRAIN_ID && !cityAt(state, tile.hex)) {
      throw new RuleError(`City tile ${hexKey(tile.hex)} has no city`);
    }
  }
}

/**
 * Capture by movement (design doc 6.5): a player whose units end a move in an
 * enemy city takes it over. Enemy defenders always block the move, so the city
 * is empty of them at this point.
 */
export function captureCity(
  state: GameState,
  rules: GameRules,
  playerId: string,
  h: Hex,
): { readonly state: GameState; readonly events: readonly CityCapturedEvent[] } {
  const city = cityAt(state, h);
  if (!city || !atWar(state, city.ownerId, playerId)) return { state, events: [] };
  const event: CityCapturedEvent = {
    type: "cityCaptured",
    cityId: city.id,
    capital: city.capital,
    previousOwnerId: city.ownerId,
    newOwnerId: playerId,
  };
  // Work in progress belongs to the old owner and is lost; a captured capital is nobody's capital any more,
  // but whoever had no city left governs from here.
  // A city taken back by its original owner is loyal again; others start with low loyalty. Citizens flee.
  const captured: City = {
    ...city,
    ownerId: playerId,
    capital: hasNoCity(state, playerId),
    provinceSeat: false,
    governor: false,
    producing: null,
    progress: 0,
    population: Math.max(1, city.population - rules.cities.populationLostOnCapture),
    food: 0,
    buildings: buildingsAfterCapture(rules, city),
    loyalty: playerId === city.originalOwnerId ? 100 : rules.stability.loyaltyAfterCapture,
    crisisTurns: 0,
  };
  return { state: { ...state, cities: { ...state.cities, [city.id]: captured } }, events: [event] };
}

export type FoundCityRejection =
  | { readonly ok: false; readonly reason: "unknown-unit" | "not-your-unit" | "cannot-found" | "invalid-name" }
  | { readonly ok: false; readonly reason: "not-enough-moves"; readonly needed: number; readonly movesLeft: number }
  | { readonly ok: false; readonly reason: "already-city" | "on-water" }
  | { readonly ok: false; readonly reason: "foreign-land"; readonly ownerId: string }
  | { readonly ok: false; readonly reason: "too-close-to-city"; readonly cityId: string; readonly minDistance: number };

/** Whether settlers `unitId` may found a city where it stands (design doc 13, phase 1). */
export function checkFoundCity(state: GameState, rules: GameRules, unitId: string, name: string): FoundCityRejection | null {
  const unit = state.units[unitId];
  if (!unit) return { ok: false, reason: "unknown-unit" };
  if (unit.ownerId !== state.currentPlayerId) return { ok: false, reason: "not-your-unit" };
  if (!getUnitType(rules.units, unit.typeId).foundsCity) return { ok: false, reason: "cannot-found" };
  if (unit.movesLeft < 1) return { ok: false, reason: "not-enough-moves", needed: 1, movesLeft: unit.movesLeft };
  if (cityAt(state, unit.hex)) return { ok: false, reason: "already-city" };
  if (isWater(state, rules, unit.hex)) return { ok: false, reason: "on-water" };
  const minDistance = rules.cities.minCityDistance;
  const near = Object.values(state.cities).find((c) => hexDistance(c.hex, unit.hex) < minDistance);
  if (near) return { ok: false, reason: "too-close-to-city", cityId: near.id, minDistance };
  const owner = landOwner(state, rules, unit.hex);
  if (owner !== null && owner !== unit.ownerId) return { ok: false, reason: "foreign-land", ownerId: owner };
  if (name.trim() === "") return { ok: false, reason: "invalid-name" };
  return null;
}

/**
 * Founds the city (call checkFoundCity first): the tile becomes a city tile and
 * the settlers are used up. A player without a capital gets the new city as capital.
 */
export function foundCity(
  state: GameState,
  rules: GameRules,
  unitId: string,
  name: string,
): { readonly state: GameState; readonly events: readonly CityFoundedEvent[] } {
  const unit = state.units[unitId]!;
  let number = state.nextCityId;
  while (state.cities[`c${number}`]) number++;
  const hasCapital = Object.values(state.cities).some((c) => c.capital && c.ownerId === unit.ownerId);
  const city = newCity({
    id: `c${number}`,
    name: name.trim(),
    ownerId: unit.ownerId,
    hex: unit.hex,
    capital: !hasCapital,
    population: rules.cities.foundedPopulation,
  });
  const { col, row } = hexToOffset(unit.hex);
  const tiles = state.map.tiles.map((t, i) => (i === row * state.map.width + col ? { ...t, terrainId: CITY_TERRAIN_ID } : t));
  const units = { ...state.units };
  delete units[unitId];
  const next: GameState = {
    ...state,
    map: { ...state.map, tiles },
    units,
    cities: { ...state.cities, [city.id]: city },
    nextCityId: number + 1,
  };
  return { state: next, events: [{ type: "cityFounded", cityId: city.id, name: city.name, ownerId: city.ownerId, unitId }] };
}

/** First name no city uses yet: from the current player's civilization, then from the common list. */
export function suggestCityName(state: GameState, rules: GameRules): string {
  const used = new Set(Object.values(state.cities).map((c) => c.name));
  const names = [...(civilizationOf(state, rules, state.currentPlayerId)?.cityNames ?? []), ...rules.cities.cityNames];
  return names.find((n) => !used.has(n)) ?? `City ${Object.keys(state.cities).length + 1}`;
}

/** Production cost of a unit type, a wonder or a building. */
export function productionCost(rules: GameRules, id: string): number {
  return (getWonder(rules, id) ?? getBuilding(rules, id))?.cost ?? getUnitType(rules.units, id).productionCost;
}

export type ProductionKind = "unit" | "wonder" | "building";

/** What kind of thing the id of something being built stands for. */
export function productionKind(rules: GameRules, id: string): ProductionKind {
  return getWonder(rules, id) ? "wonder" : getBuilding(rules, id) ? "building" : "unit";
}

export type ProductionPart = {
  readonly source: "base" | "capital" | "terrain" | "buildings" | "effects" | "stability";
  readonly amount: number;
};

/** Production per turn with its sources, so the UI can explain the total (design doc 11.2). */
export function cityProduction(
  state: GameState,
  rules: GameRules,
  city: City,
): { readonly parts: readonly ProductionPart[]; readonly total: number } {
  const parts: ProductionPart[] = [{ source: "base", amount: rules.cities.baseProduction }];
  if (city.capital) parts.push({ source: "capital", amount: rules.cities.capitalProduction });
  const terrain = workedFields(state, rules, city).reduce((sum, f) => sum + f.production, 0);
  if (terrain > 0) parts.push({ source: "terrain", amount: terrain });
  const built = buildingBonus(rules, city, "production");
  if (built > 0) parts.push({ source: "buildings", amount: built });
  const bonus = effectTotal(state, rules, city.ownerId, "cityProduction");
  if (bonus !== 0) parts.push({ source: "effects", amount: bonus });
  const gross = parts.reduce((sum, p) => sum + p.amount, 0);
  const lost = Math.ceil((gross * (100 - cityStability(state, rules, city).level.productionPercent)) / 100);
  if (lost > 0) parts.push({ source: "stability", amount: -lost });
  return { parts, total: gross - lost };
}

/** Turns until the current unit is done, counting this turn's production; null when idle or when it cannot be finished. */
export function turnsToComplete(state: GameState, rules: GameRules, city: City): number | null {
  if (!city.producing) return null;
  const missing = productionCost(rules, city.producing) - city.progress;
  const perTurn = cityProduction(state, rules, city).total;
  if (perTurn <= 0) return null;
  const built = Math.max(1, Math.ceil(missing / perTurn));
  if (city.population >= neededPopulation(rules, city.producing)) return built;
  // Settlers of a small city wait for the next citizen, who arrives after that turn's production.
  const growth = cityFood(state, rules, city).turns;
  return growth === null ? null : Math.max(built, growth + 1);
}

export type ProductionRejection =
  | { readonly ok: false; readonly reason: "unknown-city" | "not-your-city" }
  | { readonly ok: false; readonly reason: "unknown-unit-type"; readonly unitTypeId: string }
  | { readonly ok: false; readonly reason: "tech-missing"; readonly unitTypeId: string; readonly techId: string }
  | { readonly ok: false; readonly reason: "obsolete"; readonly unitTypeId: string; readonly newTypeId: string }
  | { readonly ok: false; readonly reason: "resource-missing"; readonly unitTypeId: string; readonly missing: readonly string[] }
  | { readonly ok: false; readonly reason: "wonder-built"; readonly wonderId: string }
  | { readonly ok: false; readonly reason: "building-exists" | "building-missing"; readonly buildingId: string }
  | { readonly ok: false; readonly reason: "not-coastal" };

export function checkSetProduction(
  state: GameState,
  rules: GameRules,
  cityId: string,
  unitTypeId: string | null,
): ProductionRejection | null {
  const city = state.cities[cityId];
  if (!city) return { ok: false, reason: "unknown-city" };
  if (city.ownerId !== state.currentPlayerId) return { ok: false, reason: "not-your-city" };
  const wonder = unitTypeId === null ? undefined : getWonder(rules, unitTypeId);
  if (wonder) {
    if (state.wonders[wonder.id]) return { ok: false, reason: "wonder-built", wonderId: wonder.id };
    if (wonder.requires && !knowsTech(state, city.ownerId, wonder.requires)) {
      return { ok: false, reason: "tech-missing", unitTypeId: wonder.id, techId: wonder.requires };
    }
    return null;
  }
  const building = unitTypeId === null ? undefined : getBuilding(rules, unitTypeId);
  if (building) {
    if (city.buildings.includes(building.id)) return { ok: false, reason: "building-exists", buildingId: building.id };
    if (building.requires && !knowsTech(state, city.ownerId, building.requires)) {
      return { ok: false, reason: "tech-missing", unitTypeId: building.id, techId: building.requires };
    }
    if (!fitsPlace(state, rules, city, building)) return { ok: false, reason: "not-coastal" };
    return null;
  }
  if (unitTypeId !== null && !rules.units.unitTypes.some((t) => t.id === unitTypeId)) {
    return { ok: false, reason: "unknown-unit-type", unitTypeId };
  }
  if (unitTypeId !== null && !canBuildUnit(state, rules, city.ownerId, unitTypeId)) {
    const tech = requiredTech(rules, unitTypeId);
    const newer = successorOf(state, rules, city.ownerId, unitTypeId);
    if (newer) return { ok: false, reason: "obsolete", unitTypeId, newTypeId: newer.id };
    if (!tech) return { ok: false, reason: "unknown-unit-type", unitTypeId };
    return { ok: false, reason: "tech-missing", unitTypeId, techId: tech.id };
  }
  const base = unitTypeId === null ? undefined : getUnitType(rules.units, unitTypeId).needsBuilding;
  if (base && !city.buildings.includes(base)) return { ok: false, reason: "building-missing", buildingId: base };
  const missing = unitTypeId === null ? [] : missingResources(state, rules, city.ownerId, unitTypeId);
  if (missing.length > 0) return { ok: false, reason: "resource-missing", unitTypeId: unitTypeId!, missing };
  return null;
}

export type ProductionEvent = UnitProducedEvent | ProductionBlockedEvent | CivicsEvent | BuildingBuiltEvent;

/** A building is finished once; afterwards the city waits for a new order. */
function buildBuilding(state: GameState, rules: GameRules, city: City, buildingId: string, events: ProductionEvent[]): GameState {
  const cost = getBuilding(rules, buildingId)!.cost;
  const progress = city.progress + cityProduction(state, rules, city).total;
  const updated =
    progress < cost
      ? { ...city, progress }
      : { ...city, producing: null, progress: progress - cost, buildings: [...city.buildings, buildingId] };
  if (progress >= cost) events.push({ type: "buildingBuilt", buildingId, cityId: city.id });
  return { ...state, cities: { ...state.cities, [city.id]: updated } };
}

/**
 * A wonder exists once: finished, it belongs to the city; built elsewhere first,
 * the city stops and keeps its progress for something else.
 */
function buildWonder(state: GameState, rules: GameRules, city: City, wonderId: string, events: ProductionEvent[]): GameState {
  if (state.wonders[wonderId]) {
    events.push({ type: "wonderLost", wonderId, cityId: city.id });
    return { ...state, cities: { ...state.cities, [city.id]: { ...city, producing: null } } };
  }
  const cost = getWonder(rules, wonderId)!.cost;
  const progress = city.progress + cityProduction(state, rules, city).total;
  if (progress < cost) return { ...state, cities: { ...state.cities, [city.id]: { ...city, progress } } };
  events.push({ type: "wonderBuilt", wonderId, cityId: city.id });
  return {
    ...state,
    wonders: { ...state.wonders, [wonderId]: { cityId: city.id } },
    cities: { ...state.cities, [city.id]: { ...city, producing: null, progress: progress - cost } },
  };
}

/**
 * Production at the start of a player's turn: every city of that player adds its
 * production and delivers the unit when complete. Progress beyond the cost carries
 * over and the city keeps building the same type. If the hex is full, the unit waits;
 * settlers also wait until the city can spare a citizen.
 */
export function runProduction(
  state: GameState,
  rules: GameRules,
  playerId: string,
): { readonly state: GameState; readonly events: readonly ProductionEvent[] } {
  const events: ProductionEvent[] = [];
  let next = state;
  const own = Object.values(state.cities)
    .filter((c) => c.ownerId === playerId && c.producing !== null)
    .sort((a, b) => a.id.localeCompare(b.id));
  for (const city of own) {
    const unitTypeId = city.producing!;
    if (getWonder(rules, unitTypeId)) {
      next = buildWonder(next, rules, city, unitTypeId, events);
      continue;
    }
    if (getBuilding(rules, unitTypeId)) {
      next = buildBuilding(next, rules, city, unitTypeId, events);
      continue;
    }
    const cost = getUnitType(rules.units, unitTypeId).productionCost;
    let progress = city.progress + cityProduction(next, rules, city).total;
    let population = city.population;
    const missing = progress >= cost ? missingResources(next, rules, playerId, unitTypeId) : [];
    if (missing.length > 0) {
      progress = cost;
      events.push({ type: "productionBlocked", cause: "resources", cityId: city.id, unitTypeId, missing });
    } else if (progress >= cost && city.population < neededPopulation(rules, unitTypeId)) {
      progress = cost;
      events.push({ type: "productionBlocked", cause: "population", cityId: city.id, unitTypeId, needed: neededPopulation(rules, unitTypeId) });
    } else if (progress >= cost) {
      const fit = canFit(next, rules, unitTypeId, playerId, city.hex);
      if (fit.ok) {
        const unitId = `u${next.nextUnitId}`;
        const experience = levelFor(rules, buildingBonus(rules, city, "experience"));
        next = placeUnit(next, rules, { ownerId: playerId, typeId: unitTypeId, hex: city.hex, experience });
        events.push({ type: "unitProduced", cityId: city.id, unitId, unitTypeId });
        progress -= cost;
        population -= populationCost(rules, unitTypeId);
      } else {
        progress = cost;
        const { needed, free } = fit.reason === "no-space" ? fit : { needed: 0, free: 0 };
        events.push({ type: "productionBlocked", cause: "no-space", cityId: city.id, unitTypeId, needed, free });
      }
    }
    next = { ...next, cities: { ...next.cities, [city.id]: { ...city, progress, population } } };
  }
  return { state: next, events };
}
