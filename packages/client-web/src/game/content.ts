import {
  generateScenario,
  loadScenario,
  nextRandom,
  setDifficulty,
  startExploration,
  type GameRules,
  type GameState,
  type MapDefinition,
  type Player,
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

const terrainColors: Readonly<Record<string, string>> = Object.fromEntries(terrainRules.terrains.map((t) => [t.id, t.color]));

/** Colors to choose from; players are named after them. */
export const PLAYER_COLORS: readonly { readonly name: string; readonly color: string }[] = [
  // Chosen so that people with a color vision deficiency can tell them apart as well.
  { name: "Red", color: "#d03b2e" },
  { name: "Blue", color: "#2f6bd8" },
  { name: "Gold", color: "#c08a00" },
  { name: "Purple", color: "#b84fae" },
  { name: "Teal", color: "#0a9d86" },
  { name: "Black", color: "#30343b" },
];

export type MapDisplay = {
  readonly terrainColors: Readonly<Record<string, string>>;
  readonly playerColors: Readonly<Record<string, string>>;
};

/** Display-only colors of a game; saves from before colors could be chosen get the standard ones. */
export function displayFor(players: readonly Player[]): MapDisplay {
  return { terrainColors, playerColors: Object.fromEntries(players.map((p, i) => [p.id, p.color ?? PLAYER_COLORS[i % PLAYER_COLORS.length]!.color])) };
}

/** A new random seed, so every game rolls its own combat results and historical events. */
export function randomSeed(): number {
  return Math.floor(Math.random() * 2 ** 32);
}

export type MapChoice = "twin-rivers" | "small" | "medium" | "large" | "huge" | "lakes" | "islands";

/** Maps offered for a new game; those with a size are generated (engine/mapgen.ts). */
export const MAP_CHOICES: readonly {
  readonly id: MapChoice;
  readonly name: string;
  readonly size?: { readonly width: number; readonly height: number };
  readonly maxPlayers: number;
  readonly sea?: "lakes" | "islands";
}[] = [
  { id: "twin-rivers", name: "Twin Rivers (20×10)", maxPlayers: 2 },
  { id: "small", name: "Random, small (18×12)", size: { width: 18, height: 12 }, maxPlayers: 2 },
  { id: "medium", name: "Random, medium (24×16)", size: { width: 24, height: 16 }, maxPlayers: 3 },
  { id: "large", name: "Random, large (30×18)", size: { width: 30, height: 18 }, maxPlayers: 4 },
  { id: "huge", name: "Random, huge (36×22)", size: { width: 36, height: 22 }, maxPlayers: 4 },
  { id: "lakes", name: "Random, lakes (30×18)", size: { width: 30, height: 18 }, maxPlayers: 4, sea: "lakes" },
  { id: "islands", name: "Random, islands (36×22)", size: { width: 36, height: 22 }, maxPlayers: 4, sea: "islands" },
];

/** Civilization drawn by lot among those nobody has chosen. */
export const RANDOM_CIVILIZATION = "random";

/** One player of a new game. */
export type Side = {
  readonly controller: "human" | "ai";
  readonly civilizationId: string;
  /** Name of one of PLAYER_COLORS. */
  readonly color: string;
};

export type NewGameOptions = {
  readonly map: MapChoice;
  /** In turn order; several humans share the screen (hotseat). */
  readonly sides: readonly Side[];
  readonly difficulty: string;
  /** Start on a map nobody has explored; otherwise land and cities are known. */
  readonly unexplored: boolean;
  /** Fixed seed for map, combat results and events; random when left out. */
  readonly seed?: number;
};

export const DEFAULT_GAME: NewGameOptions = {
  map: "twin-rivers",
  sides: [
    { controller: "human", civilizationId: "ardenians", color: "Red" },
    { controller: "ai", civilizationId: RANDOM_CIVILIZATION, color: "Blue" },
  ],
  difficulty: difficultyRules.default,
  unexplored: true,
};

/** Fixed civilizations stay; the others are drawn from those left, depending only on the seed. */
function drawCivilizations(sides: readonly Side[], gameRules: GameRules, seed: number): string[] {
  const chosen = sides.map((s) => s.civilizationId);
  const left = gameRules.civilizations.civilizations.map((c) => c.id).filter((id) => !chosen.includes(id));
  let rng = seed >>> 0;
  return chosen.map((id) => {
    if (id !== RANDOM_CIVILIZATION) return id;
    const roll = nextRandom(rng);
    rng = roll.state;
    return left.splice(Math.floor(roll.value * left.length), 1)[0] ?? gameRules.civilizations.civilizations[0]!.id;
  });
}

/** A fresh game. */
export function newGame(options: NewGameOptions = DEFAULT_GAME, gameRules: GameRules = rules): GameState {
  const seed = options.seed ?? randomSeed();
  const choice = MAP_CHOICES.find((m) => m.id === options.map)!;
  const sides = options.sides.slice(0, choice.maxPlayers);
  const civilizations = drawCivilizations(sides, gameRules, seed);
  const players = sides.map((side, i) => ({
    id: `p${i + 1}`,
    name: side.color,
    color: PLAYER_COLORS.find((c) => c.name === side.color)?.color ?? PLAYER_COLORS[i]!.color,
    civilizationId: civilizations[i]!,
  }));
  const base = twinRiversScenario as unknown as ScenarioDefinition;
  const { map, scenario } = choice.size
    ? generateScenario({ ...choice.size, seed, ...(choice.sea ? { sea: choice.sea } : {}) }, players)
    : { map: twinRiversMap as unknown as MapDefinition, scenario: { ...base, players, seed } };
  // The first cities are named by the civilization that lives there.
  const cities = scenario.cities.map((city) => {
    const own = scenario.cities.filter((c) => c.ownerId === city.ownerId);
    const owner = players.find((p) => p.id === city.ownerId);
    const names = gameRules.civilizations.civilizations.find((c) => c.id === owner?.civilizationId)?.cityNames ?? [];
    return { ...city, name: names[own.indexOf(city)] ?? city.name };
  });
  let state = setDifficulty(loadScenario({ ...scenario, cities }, map, gameRules), gameRules, options.difficulty);
  state = { ...state, players: state.players.map((p, i) => ({ ...p, color: players[i]!.color, controller: sides[i]!.controller })) };
  return options.unexplored ? startExploration(state, gameRules) : state;
}

export const initialState = newGame();

/** Definitions of the default scenario, the starting point of the editor. */
export const defaultDefinitions = {
  map: twinRiversMap as unknown as MapDefinition,
  scenario: twinRiversScenario as unknown as ScenarioDefinition,
};
