import { describe, it } from "vitest";
import {
  applyAction,
  loadScenario,
  nextAiAction,
  setController,
  type GameRules,
  type GameState,
  type MapDefinition,
  type ScenarioDefinition,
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
import testMap from "@empire/data/maps/test-map.json";
import testScenario from "@empire/data/scenarios/test-scenario.json";
import twinRiversMap from "@empire/data/maps/twin-rivers.json";
import twinRiversScenario from "@empire/data/scenarios/twin-rivers.json";

/**
 * Balance report (not a regular test): \`npm run balance\` lets the AI play
 * both sides for several seeds and prints winners, conditions and lengths.
 */

const rules: GameRules = {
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

const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const MAX_TURNS = 120;

const SCENARIOS = [
  { scenario: twinRiversScenario, map: twinRiversMap },
  { scenario: testScenario, map: testMap },
] as const;

function playOut(scenario: unknown, map: unknown, seed: number): GameState {
  let state = loadScenario({ ...(scenario as ScenarioDefinition), seed }, map as MapDefinition, rules);
  state = setController(setController(state, "p1", "ai"), "p2", "ai");
  let actions = 0;
  while (state.winnerId === null && state.turn <= MAX_TURNS && actions < 20000) {
    const result = applyAction(state, rules, nextAiAction(state, rules));
    if (!result.ok) throw new Error(`seed ${seed}: AI action rejected: ${result.rejection.reason}`);
    state = result.state;
    actions++;
  }
  return state;
}

describe.runIf(import.meta.env.MODE === "balance")("balance report", () => {
  it("plays AI against AI", () => {
    const rows = SCENARIOS.flatMap(({ scenario, map }) =>
      SEEDS.map((seed) => {
        const end = playOut(scenario, map, seed);
        const cities = (p: string) => Object.values(end.cities).filter((c) => c.ownerId === p).length;
        return `${scenario.id} seed ${seed}: winner ${end.winnerId ?? "none"} (${end.victoryCondition ?? "-"}) turn ${end.turn}, cities ${cities("p1")}:${cities("p2")}`;
      }),
    );
    (globalThis as unknown as { console: { log: (s: string) => void } }).console.log(rows.join("\n"));
  }, 600_000);
});
