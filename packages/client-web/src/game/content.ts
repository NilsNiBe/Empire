import {
  generateScenario,
  loadScenario,
  setController,
  setDifficulty,
  startExploration,
  type GameRules,
  type GameState,
  type MapDefinition,
  type ScenarioDefinition,
  type TerrainType,
} from "@empire/engine";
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
import difficultyRules from "@empire/data/difficulty.json";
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

/** A new random seed, so every game rolls its own combat results and historical events. */
export function randomSeed(): number {
  return Math.floor(Math.random() * 2 ** 32);
}

export type MapChoice = "twin-rivers" | "small" | "medium" | "large";

/** Maps offered for a new game; those with a size are generated (engine/mapgen.ts). */
export const MAP_CHOICES: readonly {
  readonly id: MapChoice;
  readonly name: string;
  readonly size?: { readonly width: number; readonly height: number };
}[] = [
  { id: "twin-rivers", name: "Twin Rivers (20×10)" },
  { id: "small", name: "Random, small (18×12)", size: { width: 18, height: 12 } },
  { id: "medium", name: "Random, medium (22×14)", size: { width: 22, height: 14 } },
  { id: "large", name: "Random, large (30×18)", size: { width: 30, height: 18 } },
];

export type NewGameOptions = {
  readonly map: MapChoice;
  /** Who plays Blue: the computer, or a second player at the same screen (hotseat). */
  readonly opponent: "ai" | "human";
  readonly difficulty: string;
  /** Start on a map nobody has explored; otherwise land and cities are known. */
  readonly unexplored: boolean;
  /** Fixed seed for map, combat results and events; random when left out. */
  readonly seed?: number;
};

export const DEFAULT_GAME: NewGameOptions = { map: "twin-rivers", opponent: "ai", difficulty: difficultyRules.default, unexplored: true };

/** A fresh game. Red is always human. */
export function newGame(options: NewGameOptions = DEFAULT_GAME, gameRules: GameRules = rules): GameState {
  const seed = options.seed ?? randomSeed();
  const size = MAP_CHOICES.find((m) => m.id === options.map)?.size;
  const twinRivers = {
    map: twinRiversMap as unknown as MapDefinition,
    scenario: { ...(twinRiversScenario as unknown as ScenarioDefinition), seed },
  };
  const { map, scenario } = size ? generateScenario({ ...size, seed }, twinRivers.scenario.players) : twinRivers;
  const loaded = setDifficulty(loadScenario(scenario, map, gameRules), gameRules, options.difficulty);
  const start = options.unexplored ? startExploration(loaded, gameRules) : loaded;
  return setController(start, "p2", options.opponent);
}

export const initialState = newGame();

/** Definitions of the default scenario, the starting point of the editor. */
export const defaultDefinitions = {
  map: twinRiversMap as unknown as MapDefinition,
  scenario: twinRiversScenario as unknown as ScenarioDefinition,
};
