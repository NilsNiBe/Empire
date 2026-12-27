/**
 * Test-only helpers: the real rule data from packages/data. Not exported from
 * index.ts; engine code itself always receives rules as parameters.
 */
import combatRules from "@empire/data/combat.json";
import buildingRules from "@empire/data/buildings.json";
import cityRules from "@empire/data/cities.json";
import economyRules from "@empire/data/economy.json";
import stabilityRules from "@empire/data/stability.json";
import resourceRules from "@empire/data/resources.json";
import governmentRules from "@empire/data/governments.json";
import wonderRules from "@empire/data/wonders.json";
import civilizationRules from "@empire/data/civilizations.json";
import diplomacyRules from "@empire/data/diplomacy.json";
import climateRules from "@empire/data/climate.json";
import eventRules from "@empire/data/events.json";
import difficultyRules from "@empire/data/difficulty.json";
import supplyRules from "@empire/data/supply.json";
import technologyRules from "@empire/data/technologies.json";
import terrainRules from "@empire/data/terrain.json";
import unitRules from "@empire/data/units.json";
import type { GameRules } from "./state";

export const testRules: GameRules = {
  terrain: terrainRules,
  units: unitRules,
  combat: combatRules,
  cities: cityRules,
  buildings: buildingRules,
  technologies: technologyRules,
  supply: supplyRules,
  economy: economyRules,
  stability: stabilityRules,
  resources: resourceRules,
  governments: governmentRules,
  wonders: wonderRules,
  civilizations: civilizationRules,
  diplomacy: diplomacyRules,
  climate: climateRules,
  events: eventRules,
  difficulty: difficultyRules,
};
