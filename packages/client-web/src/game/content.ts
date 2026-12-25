import {
  loadScenario,
  setController,
  type GameRules,
  type GameState,
  type MapDefinition,
  type ScenarioDefinition,
  type TerrainType,
} from "@empire/engine";
import combatRules from "@empire/data/combat.json";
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
import supplyRules from "@empire/data/supply.json";
import technologyRules from "@empire/data/technologies.json";
import terrainRules from "@empire/data/terrain.json";
import unitRules from "@empire/data/units.json";
import twinRiversMap from "@empire/data/maps/twin-rivers.json";
import twinRiversScenario from "@empire/data/scenarios/twin-rivers.json";

/** Terrain rules plus client-only display fields from terrain.json. */
export type TerrainDisplay = TerrainType & { readonly color: string };

export const rules: GameRules = {
  terrain: terrainRules,
  units: unitRules,
  combat: combatRules,
  cities: cityRules,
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
};

export const terrainById: Readonly<Record<string, TerrainDisplay>> = Object.fromEntries(
  terrainRules.terrains.map((t) => [t.id, t]),
);

export const riverCrossingExtraCost = terrainRules.riverCrossingExtraCost;

/** Display-only colors, read from the same JSON files the engine uses. */
export const mapDisplay = {
  terrainColors: Object.fromEntries(terrainRules.terrains.map((t) => [t.id, t.color])),
  playerColors: Object.fromEntries(twinRiversScenario.players.map((p) => [p.id, p.color])),
};

export type MapDisplay = typeof mapDisplay;

export const scenarioId = twinRiversScenario.id;

/** A new random seed, so every game rolls its own combat results and historical events. */
export function randomSeed(): number {
  return Math.floor(Math.random() * 2 ** 32);
}

/**
 * A fresh game on the balanced, point-symmetric default scenario (scripts/mirror-scenario.mjs).
 * Red is always human; Blue is the AI unless both play at one screen (hotseat).
 */
export function newGame(blueIsAi: boolean, gameRules: GameRules = rules, seed = randomSeed()): GameState {
  const scenario = { ...(twinRiversScenario as unknown as ScenarioDefinition), seed };
  return setController(loadScenario(scenario, twinRiversMap as unknown as MapDefinition, gameRules), "p2", blueIsAi ? "ai" : "human");
}

export const initialState = newGame(true);

/** Definitions of the default scenario, the starting point of the editor. */
export const defaultDefinitions = {
  map: twinRiversMap as unknown as MapDefinition,
  scenario: twinRiversScenario as unknown as ScenarioDefinition,
};
