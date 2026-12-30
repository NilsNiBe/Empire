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
import twinRiversMap from "@empire/data/maps/twin-rivers.json";
import twinRiversScenario from "@empire/data/scenarios/twin-rivers.json";
import type { MapDefinition } from "./map";
import { loadScenario, type ScenarioDefinition } from "./scenario";
import type { GameRules, GameState } from "./state";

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

/**
 * What both players of the test games know: infantry, simple buildings and railways as in an early
 * industrial age, without the technologies that change numbers.
 */
export const TEST_TECHNOLOGIES = ["pottery", "bronze_working", "writing", "rifling", "railway_engineering"] as const;

/**
 * Twin Rivers some turns later: Redhold (2,1) and Westford (5,4) for red, Bluecrest (17,8) and
 * Eastmere (14,5) for blue, each pair joined by a railway, and settlers beside both capitals.
 */
export function settledTwinRivers(): GameState {
  const map = twinRiversMap as unknown as MapDefinition;
  const scenario = twinRiversScenario as unknown as ScenarioDefinition;
  const opposite = ([col, row]: readonly [number, number]) => [map.width - 1 - col, map.height - 1 - row] as const;
  const places = [
    { id: "c1", name: "Redhold", ownerId: "p1", at: [2, 1] as const, capital: true },
    { id: "c2", name: "Westford", ownerId: "p1", at: [5, 4] as const },
    { id: "c3", name: "Bluecrest", ownerId: "p2", at: opposite([2, 1]), capital: true },
    { id: "c4", name: "Eastmere", ownerId: "p2", at: opposite([5, 4]) },
  ];
  const railway = ([[2, 1], [3, 2], [3, 3], [4, 4], [5, 4]] as const).map(([col, row]) => [col, row] as const);
  const rows = map.rows.map((line, row) => [...line].map((symbol, col) => (places.some((c) => c.at[0] === col && c.at[1] === row) ? "C" : symbol)).join(""));
  return loadScenario(
    {
      ...scenario,
      players: scenario.players.map((p) => ({ ...p, technologies: TEST_TECHNOLOGIES })),
      cities: places,
      fortifications: places.filter((c) => c.capital).map(({ at }) => ({ at, level: 1 })),
      units: [
        { ownerId: "p1", typeId: "settlers", at: [1, 2] },
        { ownerId: "p2", typeId: "settlers", at: opposite([1, 2]) },
      ],
    },
    { ...map, rows, railways: [railway, railway.map(opposite)] },
    testRules,
  );
}
