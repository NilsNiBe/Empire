import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  applyAction,
  loadScenario,
  nextAiAction,
  offsetToHex,
  setController,
  type Action,
  type GameEvent,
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

/**
 * Golden scenarios (ARCHITECTURE.md, porting path 3): scenario + actions ->
 * expected events and final state, stored as JSON in packages/data/golden.
 * Any engine implementation must reproduce them exactly.
 *
 * Normal runs only replay the JSON files. `npm run golden:update` re-records
 * them from the cases below after an intended rule change.
 */

const GOLDEN_DIR = join(import.meta.dirname, "../packages/data/golden");
const UPDATE = import.meta.env.MODE === "update";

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
const SCENARIOS: Record<string, () => GameState> = {
  "test-scenario": () =>
    loadScenario(testScenario as unknown as ScenarioDefinition, testMap as unknown as MapDefinition, rules),
};

type GoldenFile = {
  readonly name: string;
  readonly description: string;
  readonly scenarioId: string;
  /** Players handed to the AI before the first action. */
  readonly aiPlayers: readonly string[];
  /** When true, every action was chosen by nextAiAction; ports of the AI can check their choices too. */
  readonly aiChoices: boolean;
  readonly steps: readonly { readonly action: Action; readonly events: readonly GameEvent[] }[];
  readonly finalState: GameState;
};

type GoldenCase = {
  readonly name: string;
  readonly description: string;
  readonly aiPlayers?: readonly string[];
  /** Fixed actions, or null to let the AI play up to `aiActions` actions. */
  readonly actions: readonly Action[] | null;
  readonly aiActions?: number;
};

const at = (col: number, row: number) => offsetToHex({ col, row });
const END: Action = { type: "endTurn" };
const rounds = (n: number): Action[] => Array.from({ length: 2 * n }, () => END);

const CASES: readonly GoldenCase[] = [
  {
    name: "move-and-fight",
    description: "Cavalry crosses the river and attacks a stack; a command group moves; turns pass.",
    actions: [
      { type: "moveUnit", unitId: "u15", to: at(10, 4) },
      { type: "moveGroup", unitIds: ["u13", "u14"], to: at(6, 1) },
      END,
      END,
      { type: "moveUnit", unitId: "u15", to: at(11, 4) },
      { type: "attack", attackerId: "u15", targetId: "u25" },
      END,
    ],
  },
  {
    name: "economy",
    description: "Production with overflow, a province seat, buying a unit, research completing a technology, then building the unlocked tank.",
    actions: [
      { type: "setProduction", cityId: "c1", unitTypeId: "infantry" },
      { type: "setProduction", cityId: "c2", unitTypeId: "cavalry" },
      { type: "setResearch", techId: "motorization" },
      { type: "setProvinceSeat", cityId: "c2", seat: true },
      { type: "buyUnit", cityId: "c1" },
      ...rounds(4),
      { type: "setProduction", cityId: "c1", unitTypeId: "tank" },
      ...rounds(3),
    ],
  },
  {
    name: "found-and-capture",
    description: "Settlers found a city; cavalry captures an undefended enemy city over two turns.",
    actions: [
      { type: "foundCity", unitId: "u32", name: "Northgate" },
      { type: "moveUnit", unitId: "u15", to: at(9, 4) },
      END,
      END,
      { type: "moveUnit", unitId: "u15", to: at(11, 2) },
      END,
    ],
  },
  {
    name: "infrastructure",
    description: "A railway project to a newly founded city is built over several turns; a governor runs a city.",
    actions: [
      { type: "foundCity", unitId: "u32", name: "Northgate" },
      { type: "startRailProject", fromCityId: "c1", toCityId: "c5" },
      { type: "setGovernor", cityId: "c2", on: true },
      ...rounds(6),
    ],
  },
  {
    name: "diplomacy",
    description: "Peace is proposed and accepted, a research partnership follows, and war is declared once the peace has lasted.",
    actions: [
      { type: "proposeTreaty", toPlayerId: "p2", treaty: "peace" },
      END,
      { type: "answerTreaty", fromPlayerId: "p1", treaty: "peace", accept: true },
      { type: "proposeTreaty", toPlayerId: "p1", treaty: "partnership" },
      END,
      { type: "answerTreaty", fromPlayerId: "p2", treaty: "partnership", accept: true },
      ...rounds(5),
      { type: "declareWar", onPlayerId: "p2" },
      END,
    ],
  },
  {
    name: "ai-match",
    description: "Both sides played by the AI from the start until one wins (or the action limit).",
    aiPlayers: ["p1", "p2"],
    actions: null,
    aiActions: 2000,
  },
];

function initialState(aiPlayers: readonly string[]): GameState {
  return aiPlayers.reduce((s, id) => setController(s, id, "ai"), SCENARIOS["test-scenario"]!());
}

function record(c: GoldenCase): GoldenFile {
  let state = initialState(c.aiPlayers ?? []);
  const steps: { action: Action; events: readonly GameEvent[] }[] = [];
  const take = (action: Action) => {
    const result = applyAction(state, rules, action);
    if (!result.ok) throw new Error(`${c.name}: step ${steps.length} rejected: ${result.rejection.reason}`);
    steps.push({ action, events: result.events });
    state = result.state;
  };
  if (c.actions) c.actions.forEach(take);
  else while (state.winnerId === null && steps.length < (c.aiActions ?? 0)) take(nextAiAction(state, rules));
  return {
    name: c.name,
    description: c.description,
    scenarioId: "test-scenario",
    aiPlayers: c.aiPlayers ?? [],
    aiChoices: c.actions === null,
    steps,
    finalState: state,
  };
}

/** One step per line keeps diffs readable when rules change. */
function serialize(file: GoldenFile): string {
  const { steps, finalState, ...head } = file;
  const headLines = Object.entries(head).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)},`);
  const stepLines = steps.map((s, i) => `    ${JSON.stringify(s)}${i < steps.length - 1 ? "," : ""}`);
  return ["{", ...headLines, '  "steps": [', ...stepLines, "  ],", `  "finalState": ${JSON.stringify(finalState)}`, "}", ""].join("\n");
}

describe.runIf(UPDATE)("record golden scenarios", () => {
  it.each(CASES.map((c) => [c.name, c] as const))("%s", (_name, c) => {
    writeFileSync(join(GOLDEN_DIR, `${c.name}.json`), serialize(record(c)));
  });
});

describe.skipIf(UPDATE)("golden scenarios", () => {
  const files = readdirSync(GOLDEN_DIR).filter((f) => f.endsWith(".json"));

  it("exist for every case", () => {
    expect(files.sort()).toEqual(CASES.map((c) => `${c.name}.json`).sort());
  });

  it.each(files)("%s replays exactly", (file) => {
    const golden = JSON.parse(readFileSync(join(GOLDEN_DIR, file), "utf8")) as GoldenFile;
    const scenario = SCENARIOS[golden.scenarioId];
    if (!scenario) throw new Error(`Unknown scenario ${golden.scenarioId}`);
    let state = initialState(golden.aiPlayers);
    golden.steps.forEach(({ action, events }, i) => {
      if (golden.aiChoices) expect(nextAiAction(state, rules), `AI choice at step ${i}`).toEqual(action);
      const result = applyAction(state, rules, action);
      if (!result.ok) throw new Error(`${file}: step ${i} rejected: ${result.rejection.reason}`);
      expect(result.events, `events at step ${i}`).toEqual(events);
      state = result.state;
    });
    expect(state).toEqual(golden.finalState);
  });
});
