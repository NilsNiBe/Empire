import type { Action } from "./actions";
import { hasTransport, overseasSites, waitingUnits, wantedTransports } from "./aiSea";
import {
  enemyNear,
  isCitySite,
  joinedByLand,
  maxBy,
  militaryAt,
  minBy,
  needsGarrison,
  needsSea,
  onOpenSea,
  ownCities,
  SETTLE_RANGE,
  strength,
  unitStrength,
} from "./aiCommon";
import { availableBuildings, buildingYield, type Building } from "./buildings";
import { cityProduction, productionCost, productionKind, turnsToComplete, type City } from "./cities";
import { availableWonders } from "./civics";
import { atWar } from "./diplomacy";
import { domainOf, unitDomain } from "./domain";
import { buyCost, checkBuy, treasury } from "./economy";
import { fortificationLevel, maxFortificationLevel } from "./fortification";
import { hexDistance } from "./hex";
import { neededPopulation } from "./population";
import { missingResources } from "./resources";
import { cityStability } from "./stability";
import { canFit, usedSpace, type GameRules, type GameState } from "./state";
import { supplyDemand, supplyPool } from "./supply";
import { canBuildUnit } from "./technology";
import { getUnitType, type Unit, type UnitType } from "./units";
import { checkUpgrade, successorOf, upgradeCost } from "./upgrade";

/** What the computer opponent (and a city governor) builds and buys. Pure and deterministic, like ai.ts. */

/** The AI aims for one city per this many map tiles and player. */
const TILES_PER_CITY = 20;
const MIN_CITY_GOAL = 4;
/** Longest build time the AI accepts for a military unit. */
const MAX_BUILD_TURNS = 5;
/** First turn in which the AI considers wonders. */
const WONDER_FROM_TURN = 6;
/** Wonders wait while the army is weaker than this share of the strongest enemy. */
const WONDER_MIN_STRENGTH_RATIO = 0.8;
/** Longest build time the AI accepts for a building. */
const MAX_BUILDING_TURNS = 8;
/** Benefit per production point a building needs to be worth it. */
const MIN_BUILDING_VALUE = 0.15;
/** Enemy cities this close make walls worthwhile. */
const WALLS_RANGE = 7;
/** Aircraft and ships, each at most this share of the land army. */
const SPECIAL_SHARE = 0.25;
/** Benefit the AI sees in a first airfield or harbor, in the unit of buildingValue. */
const BASE_VALUE = 5;
/** Units per city that may wait for a ship before the city turns to other things. */
const LANDLOCKED_UNITS = 2;
/** Gold kept back for emergencies. */
export const GOLD_RESERVE = 10;
/** The AI refits units when it gains at least this much fighting value per 10 gold. */
const MIN_UPGRADE_GAIN = 1;
/** The AI does not buy units beyond this share of its supply. */
const SUPPLY_LIMIT = 1.2;
/** Artillery is worth more than its numbers: most targets cannot strike back. */
const RANGED_BONUS = 1.3;
/** How strongly a class loses value the more of the army already belongs to it. */
const VARIETY = 1.5;

/**
 * Every city that is idle or has just finished something gets the currently best task.
 * `state` is what the player sees, `truth` the full state (see chooseProduction).
 */
export function productionAction(state: GameState, rules: GameRules, truth: GameState = state): Action | null {
  for (const city of ownCities(state, state.currentPlayerId)) {
    if (!isOpenToChange(state, rules, city, truth)) continue;
    const { id } = chooseProduction(state, rules, city, truth);
    if (id !== city.producing) return { type: "setProduction", cityId: city.id, unitTypeId: id };
  }
  return null;
}

/** Whether a new choice costs nothing: idle, blocked, or less than one turn of work invested in a unit. */
function isOpenToChange(state: GameState, rules: GameRules, city: City, truth: GameState): boolean {
  if (city.producing === null) return true;
  const undefended = militaryAt(state, rules, city.hex, city.ownerId).length === 0 && enemyNear(state, city.hex, city.ownerId);
  if (productionKind(rules, city.producing) !== "unit") return undefended;
  if (missingResources(truth, rules, city.ownerId, city.producing).length > 0) return true;
  // Strong cities pile up more than a cheap unit costs: that is no work begun, and it carries over.
  // Right after a purchase the points match the cost exactly; that unit has to come first.
  if (city.progress > productionCost(rules, city.producing)) return true;
  // After a purchase exactly one turn of production is left over.
  return city.progress <= cityProduction(state, rules, city).total;
}

/**
 * What the AI would build in `city` now. Never looks at what `city` itself is
 * building, so the choice is stable when asked again in the same turn.
 *
 * `state` is what the player sees; enemy units are judged by it. The full state
 * `truth` only answers what every player knows: whether the own deposits still
 * deliver, and how strong each army is overall (shown in the diplomacy panel).
 */
export function chooseProduction(
  state: GameState,
  rules: GameRules,
  city: City,
  truth: GameState = state,
): { readonly id: string } {
  const me = city.ownerId;
  const buildable = rules.units.unitTypes.filter(
    (t) =>
      canBuildUnit(truth, rules, me, t.id) &&
      missingResources(truth, rules, me, t.id).length === 0 &&
      (!t.needsBuilding || city.buildings.includes(t.needsBuilding)),
  );
  const fighting = buildable.filter((t) => t.attack > 0 && !t.canFortify);
  const military = fighting.filter((t) => domainOf(t) === "land");
  const fastest = minBy(military, (t) => t.productionCost)!;
  if (needsGarrison(state, rules, city) && militaryAt(state, rules, city.hex, me).length === 0) return fastest;

  const safe = !enemyNear(state, city.hex, me);
  const others = ownCities(state, me).filter((c) => c.id !== city.id);
  const elsewhere = new Set(others.map((c) => c.producing));
  const ownUnits = Object.values(state.units).filter((u) => u.ownerId === me);
  /** Whether a unit of the type exists or is on its way in another city. */
  const provided = (type: UnitType) => elsewhere.has(type.id) || ownUnits.some((u) => u.typeId === type.id);

  const crossing = safe ? crossingTools(state, rules, city, buildable, ownUnits, others) : null;
  if (crossing) return crossing;

  const settlers = buildable.find((t) => t.foundsCity && city.population >= neededPopulation(rules, t.id));
  if (safe && settlers && !provided(settlers) && others.length + 1 < cityGoal(state) && hasCitySite(state, rules, city)) return settlers;

  const pioneers = buildable.find((t) => t.canFortify);
  const unfortified = [city, ...others].some((c) => fortificationLevel(state, c.hex) < maxFortificationLevel(rules));
  if (safe && pioneers && !provided(pioneers) && unfortified) return pioneers;

  // A safe capital builds wonders while the army holds its own; any safe city does when supply is used up.
  const enemies = state.players.filter((p) => atWar(state, p.id, me) && !state.defeatedPlayerIds.includes(p.id));
  const strongest = Math.max(0, ...enemies.map((p) => strength(truth, rules, p.id)));
  const armyHolds = strength(state, rules, me) >= strongest * WONDER_MIN_STRENGTH_RATIO;
  const supplyUsedUp = supplyDemand(state, rules, me) >= supplyPool(state, rules, me);
  if (safe && armyHolds && state.turn >= WONDER_FROM_TURN && (city.capital || supplyUsedUp)) {
    const wonder = minBy(
      availableWonders(state, rules, me).filter((w) => !elsewhere.has(w.id)),
      (w) => w.cost,
    );
    if (wonder) return wonder;
  }
  // Not more than every second city puts up buildings, so the army keeps growing meanwhile.
  const building = others.filter((c) => c.producing !== null && productionKind(rules, c.producing) === "building").length;
  // More units than supply can feed would only weaken all of them, so everything else comes first then.
  const overfed = supplyDemand(state, rules, me) > supplyPool(state, rules, me) * SUPPLY_LIMIT;
  // The same goes for an army that cannot get at anybody, and where a new unit would not even fit into the city.
  const landlocked = waitingUnits(state, rules, me) > LANDLOCKED_UNITS * (others.length + 1);
  const full = usedSpace(state, rules, city.hex) + fastest.spaceCost > rules.units.hexCapacity;
  if (safe && (overfed || landlocked || full)) {
    const useful = maxBy(availableBuildings(state, rules, city), (b) => buildingValue(state, rules, city, b));
    if (useful && buildingValue(state, rules, city, useful) > 0) return useful;
    const wonder = minBy(availableWonders(state, rules, me).filter((w) => !elsewhere.has(w.id)), (w) => w.cost);
    if (wonder) return wonder;
  }
  if (safe && armyHolds && building <= others.length / 2) {
    const best = maxBy(
      availableBuildings(state, rules, city).filter(
        (b) => (turnsToComplete(state, rules, { ...city, producing: b.id, progress: 0 }) ?? Infinity) <= MAX_BUILDING_TURNS,
      ),
      (b) => buildingValue(state, rules, city, b),
    );
    if (best && buildingValue(state, rules, city, best) >= MIN_BUILDING_VALUE) return best;
  }

  // Some aircraft and, where the enemy lives overseas, some ships beside the army.
  const armySize = ownUnits.filter((u) => unitDomain(rules, u) === "land").length;
  const special = fighting.filter((t) => {
    const domain = domainOf(t);
    if (domain === "land") return false;
    const count = ownUnits.filter((u) => unitDomain(rules, u) === domain).length + others.filter((c) => c.producing === t.id).length;
    return count < armySize * SPECIAL_SHARE && (domain === "air" || needsSea(state, rules, me));
  });
  const inTime = [...military, ...special].filter((t) => {
    const turns = turnsToComplete(state, rules, { ...city, producing: t.id, progress: 0 }) ?? Infinity;
    return turns <= MAX_BUILD_TURNS;
  });
  return maxBy(inTime, (t) => militaryValue(state, rules, me, t)) ?? fastest;
}

/** Harbor and ships for a player who has to cross the sea: first a harbor, then enough ships for those waiting. */
function crossingTools(state: GameState, rules: GameRules, city: City, buildable: readonly UnitType[], ownUnits: readonly Unit[], others: readonly City[]): UnitType | Building | null {
  const me = city.ownerId;
  if (!onOpenSea(state, rules, city.hex) || !(needsSea(state, rules, me) || overseasSites(state, rules, city.hex, me))) return null;
  const ships = rules.units.unitTypes.filter((t) => t.transportCapacity);
  const isShip = (id: string | null) => ships.some((t) => t.id === id);
  const ship = minBy(buildable.filter((t) => t.transportCapacity), (t) => t.productionCost);
  if (ship) {
    const count = ownUnits.filter((u) => isShip(u.typeId)).length + others.filter((c) => isShip(c.producing)).length;
    return count < wantedTransports(state, rules, me) ? ship : null;
  }
  const bases = new Set(ships.map((t) => t.needsBuilding));
  const provided = others.some((c) => onOpenSea(state, rules, c.hex) && (c.buildings.some((b) => bases.has(b)) || bases.has(c.producing ?? "")));
  return provided ? null : (availableBuildings(state, rules, city).find((b) => bases.has(b.id)) ?? null);
}

/** Rough benefit per turn of a building for its cost, in a city that will still grow a little. */
function buildingValue(state: GameState, rules: GameRules, city: City, building: Building): number {
  const size = Math.min(rules.cities.maxPopulation, city.population + 1);
  const yields = (kind: Parameters<typeof buildingYield>[1]) => buildingYield(building, kind, size);
  const threatened = Object.values(state.cities).some(
    (c) => atWar(state, c.ownerId, city.ownerId) && hexDistance(c.hex, city.hex) <= WALLS_RANGE,
  );
  const unstable = cityStability(state, rules, city).level !== rules.stability.levels[0];
  const benefit =
    3 * yields("production") +
    2 * yields("income") +
    1.5 * yields("research") +
    (city.population <= rules.cities.maxPopulation - 2 ? 1 * yields("food") : 0) +
    (unstable ? 0.5 : 0.05) * yields("stability") +
    0.5 * yields("culture") +
    (threatened ? 0.12 : 0) * yields("defense") +
    baseValue(state, rules, city, building) +
    1.2 * yields("experience") -
    1.5 * building.upkeep;
  return benefit / building.cost;
}

/** One base for ships or aircraft the player can already build is worth having. */
function baseValue(state: GameState, rules: GameRules, city: City, building: Building): number {
  const users = rules.units.unitTypes.filter((t) => t.needsBuilding === building.id && canBuildUnit(state, rules, city.ownerId, t.id));
  if (users.some((t) => domainOf(t) === "sea") && !onOpenSea(state, rules, city.hex)) return 0;
  if (users.length === 0 || ownCities(state, city.ownerId).some((c) => c.buildings.includes(building.id))) return 0;
  return users.some((t) => domainOf(t) === "air") || needsSea(state, rules, city.ownerId) ? BASE_VALUE : 0;
}

/** Value for money of a unit type against the enemy's army, lower the more of its class the player already has. */
function militaryValue(state: GameState, rules: GameRules, me: string, type: UnitType): number {
  const classOf = (typeId: string) => getUnitType(rules.units, typeId).targetClass;
  const enemies = Object.values(state.units).filter((u) => atWar(state, u.ownerId, me));
  const modifiers = rules.combat.classModifiersPercent[type.targetClass] ?? {};
  const matchup =
    enemies.length === 0 ? 1 : enemies.reduce((sum, u) => sum + (modifiers[classOf(u.typeId)] ?? 100) / 100, 0) / enemies.length;
  const army = Object.values(state.units).filter((u) => u.ownerId === me && getUnitType(rules.units, u.typeId).attack > 0);
  const share = army.length === 0 ? 0 : army.filter((u) => classOf(u.typeId) === type.targetClass).length / army.length;
  const power = unitStrength(type) * (type.maxHp / 10) * matchup * (type.rangedAttack ? RANGED_BONUS : 1);
  return power / Math.sqrt(type.productionCost) / (1 + VARIETY * share);
}

/** Refits the outdated unit in a city that gains most for its price. Needs the full state: only it knows whether the own deposits deliver. */
export function upgradeAction(state: GameState, rules: GameRules): Action | null {
  const me = state.currentPlayerId;
  const gold = treasury(state, me);
  const options = Object.values(state.units).flatMap((unit) => {
    if (unit.ownerId !== me) return [];
    const to = successorOf(state, rules, me, unit.typeId);
    if (!to || checkUpgrade(state, rules, unit.id)) return [];
    const from = getUnitType(rules.units, unit.typeId);
    const cost = upgradeCost(rules, from, to);
    const gain = (10 * (unitStrength(to) - unitStrength(from))) / cost;
    return gold - cost >= GOLD_RESERVE && gain >= MIN_UPGRADE_GAIN ? [{ unit, gain }] : [];
  });
  const best = maxBy(options, (o) => o.gain);
  return best ? { type: "upgradeUnit", unitId: best.unit.id } : null;
}

function cityGoal(state: GameState): number {
  return Math.max(MIN_CITY_GOAL, Math.floor(state.map.tiles.length / (TILES_PER_CITY * state.players.length)));
}

/** Room for another city nearby, on this side of the water or within reach of a ship. */
function hasCitySite(state: GameState, rules: GameRules, city: City): boolean {
  const ships = hasTransport(state, rules, city.ownerId);
  return state.map.tiles.some(
    (t) => hexDistance(t.hex, city.hex) <= SETTLE_RANGE && isCitySite(state, rules, t.hex, city.ownerId) && (ships || joinedByLand(state, rules, city.hex, t.hex)),
  );
}

/**
 * Spends gold beyond the reserve: first on defenders for threatened empty
 * cities, then on finishing whatever is cheapest to finish.
 */
export function buyAction(state: GameState, rules: GameRules, urgentOnly: boolean): Action | null {
  const me = state.currentPlayerId;
  const gold = treasury(state, me);
  const payable = ownCities(state, me).filter((c) => !checkBuy(state, rules, c.id) && gold - buyCost(rules, c) >= GOLD_RESERVE);
  if (urgentOnly) {
    const urgent = payable.find((c) => enemyNear(state, c.hex, me) && militaryAt(state, rules, c.hex, me).length === 0);
    return urgent ? { type: "buyUnit", cityId: urgent.id } : null;
  }
  const supplyLeft = supplyPool(state, rules, me) * SUPPLY_LIMIT - supplyDemand(state, rules, me);
  const useful = payable.filter((c) => {
    if ((turnsToComplete(state, rules, c) ?? Infinity) <= 1) return false;
    if (productionKind(rules, c.producing!) !== "unit") return true;
    return getUnitType(rules.units, c.producing!).supplyCost <= supplyLeft && canFit(state, rules, c.producing!, me, c.hex).ok;
  });
  const best = minBy(useful, (c) => buyCost(rules, c));
  return best ? { type: "buyUnit", cityId: best.id } : null;
}
