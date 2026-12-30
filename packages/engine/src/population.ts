import { buildingBonus } from "./buildings";
import type { City } from "./cities";
import { atWar } from "./diplomacy";
import { effectTotal } from "./effects";
import { hexDistance, hexesInRange, type Hex } from "./hex";
import { getTile } from "./map";
import type { GameRules, GameState } from "./state";
import type { TerrainType } from "./terrain";
import { fieldRadius, landOwner } from "./territory";
import { getUnitType } from "./units";

/**
 * Population: every citizen works one hex and eats food. What is left over
 * fills a store, and a full store adds a citizen. At first only the hexes beside
 * the city can be worked, from a certain size on also those behind them. Citizens
 * choose their fields themselves, the best first, so a city needs no micromanagement.
 * Hunger only stops growth; citizens are lost to settlers and conquest alone.
 */

/** A hex near a city that a citizen works. */
export type Field = { readonly hex: Hex; readonly terrain: TerrainType; readonly food: number; readonly production: number };

/** What keeps a city from growing. */
export type GrowthStop = "full-size" | "besieged" | "no-food";

export type CityFood = {
  /** The city itself, its buildings and the worked fields. */
  readonly gathered: number;
  readonly eaten: number;
  readonly surplus: number;
  /** Food that has to be collected for the next citizen. */
  readonly needed: number;
  readonly stop: GrowthStop | null;
  /** Turns until the next citizen; null while the city does not grow. */
  readonly turns: number | null;
};

export type CityGrewEvent = { readonly type: "cityGrew"; readonly cityId: string; readonly population: number };

/** How citizens rank fields: production first, but plains before a hill that feeds nobody. */
const fieldValue = (f: Field) => 3 * f.production + 2 * f.food;

/**
 * Every hex the citizens of a city could work, best first. The hexes right beside the city are always its own;
 * further away it needs land no other player owns, and a hex between two cities belongs to the closer one.
 */
function fieldsInReach(state: GameState, rules: GameRules, city: City, radius: number): Field[] {
  const rivals = Object.values(state.cities).filter((c) => c.id !== city.id && c.ownerId === city.ownerId);
  const cityNumber = (c: City) => Number(c.id.slice(1));
  const isOurs = (hex: Hex, distance: number) => {
    const owner = landOwner(state, rules, hex);
    if (owner !== null && owner !== city.ownerId) return false;
    return !rivals.some((c) => {
      const theirs = hexDistance(c.hex, hex);
      return theirs <= fieldRadius(rules, c) && (theirs < distance || (theirs === distance && cityNumber(c) < cityNumber(city)));
    });
  };
  return hexesInRange(city.hex, radius)
    .flatMap((hex): Field[] => {
      const distance = hexDistance(hex, city.hex);
      if (distance === 0 || (distance > 1 && !isOurs(hex, distance))) return [];
      const terrain = rules.terrain.terrains.find((t) => t.id === getTile(state.map, hex)?.terrainId);
      return terrain ? [{ hex, terrain, food: terrain.foodYield ?? 0, production: terrain.productionYield }] : [];
    })
    .sort((a, b) => fieldValue(b) - fieldValue(a) || hexDistance(a.hex, city.hex) - hexDistance(b.hex, city.hex));
}

type FieldCache = { readonly map: GameState["map"]; readonly rules: GameRules; readonly fields: Map<string, Field[]> };
const cache = new WeakMap<GameState["cities"], FieldCache>();

/** The fields a city works now, best first; a city larger than its surroundings has idle citizens. */
export function workedFields(state: GameState, rules: GameRules, city: City): Field[] {
  let known = cache.get(state.cities);
  if (!known || known.map !== state.map || known.rules !== rules) {
    known = { map: state.map, rules, fields: new Map() };
    cache.set(state.cities, known);
  }
  const radius = fieldRadius(rules, city);
  const key = `${city.id}|${city.ownerId}|${radius}`;
  let fields = known.fields.get(key);
  if (!fields) known.fields.set(key, (fields = fieldsInReach(state, rules, city, radius)));
  return fields.slice(0, city.population);
}

/** An enemy unit that can fight stands right beside the city. */
export function isBesieged(state: GameState, rules: GameRules, city: City): boolean {
  return Object.values(state.units).some(
    (u) => atWar(state, u.ownerId, city.ownerId) && hexDistance(u.hex, city.hex) === 1 && getUnitType(rules.units, u.typeId).attack > 0,
  );
}

export function cityFood(state: GameState, rules: GameRules, city: City): CityFood {
  const c = rules.cities;
  const gathered = workedFields(state, rules, city).reduce((sum, f) => sum + f.food, c.baseFood + effectTotal(state, rules, city.ownerId, "cityFood") + buildingBonus(rules, city, "food"));
  const eaten = city.population * c.foodPerCitizen;
  const surplus = gathered - eaten;
  const needed = c.growthBaseFood + city.population * c.growthFoodPerCitizen;
  const stop =
    city.population >= c.maxPopulation ? "full-size" : isBesieged(state, rules, city) ? "besieged" : surplus <= 0 ? "no-food" : null;
  return { gathered, eaten, surplus, needed, stop, turns: stop ? null : Math.max(1, Math.ceil((needed - city.food) / surplus)) };
}

/** Citizens a city gives for one unit of the type (settlers). */
export function populationCost(rules: GameRules, unitTypeId: string): number {
  return rules.units.unitTypes.find((t) => t.id === unitTypeId)?.populationCost ?? 0;
}

/** Size a city needs to give the citizens for a unit; the last one always stays. */
export function neededPopulation(rules: GameRules, unitTypeId: string): number {
  return 1 + populationCost(rules, unitTypeId);
}

/** Start of the owner's turn, after production: cities collect food and grow. */
export function runGrowth(state: GameState, rules: GameRules, playerId: string): { state: GameState; events: CityGrewEvent[] } {
  const events: CityGrewEvent[] = [];
  const cities = { ...state.cities };
  const own = Object.values(state.cities)
    .filter((c) => c.ownerId === playerId)
    .sort((a, b) => a.id.localeCompare(b.id));
  for (const city of own) {
    const { stop, surplus, needed } = cityFood(state, rules, city);
    if (stop) continue;
    const food = city.food + surplus;
    if (food < needed) {
      cities[city.id] = { ...city, food };
      continue;
    }
    const population = city.population + 1;
    cities[city.id] = { ...city, population, food: population >= rules.cities.maxPopulation ? 0 : food - needed };
    events.push({ type: "cityGrew", cityId: city.id, population });
  }
  return { state: { ...state, cities }, events };
}
