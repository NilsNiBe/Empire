import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "vitest";
import {
  applyAction,
  generateScenario,
  loadScenario,
  nextAiAction,
  setController,
  startExploration,
  type GameState,
  type MapDefinition,
  type ScenarioDefinition,
} from "@empire/engine";
import testMap from "@empire/data/maps/test-map.json";
import testScenario from "@empire/data/scenarios/test-scenario.json";
import twinRiversMap from "@empire/data/maps/twin-rivers.json";
import twinRiversScenario from "@empire/data/scenarios/twin-rivers.json";
import { testRules as rules } from "../../packages/engine/src/testing";

/**
 * Balance report (not a regular test): `npm run balance` lets the AI play both
 * sides for many seeds. The games are split over the part*.test.ts files, which
 * Vitest runs in parallel; scripts/balance.mjs prints the combined table.
 */

const PARTS = 18;
const MAX_TURNS = 150;
/** Output folder, shared with scripts/balance.mjs. */
const OUT_DIR = join(import.meta.dirname, "../../node_modules/.cache/balance");

const def = (scenario: unknown, map: unknown) => ({ scenario: scenario as ScenarioDefinition, map: map as MapDefinition });
const { players } = twinRiversScenario as unknown as ScenarioDefinition;
const random = (width: number, height: number, seed: number) => ({ ...generateScenario({ width, height, seed }, players), seed, label: `random-${width}x${height}` });
const GAMES = [
  ...range(1, 40).map((seed) => ({ ...def(twinRiversScenario, twinRiversMap), seed, label: "twin-rivers" })),
  ...range(1, 10).map((seed) => ({ ...def(testScenario, testMap), seed, label: "test-scenario" })),
  ...range(1, 24).map((seed) => random(18, 12, seed)),
  ...range(1, 24).map((seed) => random(22, 14, seed)),
  ...range(1, 10).map((seed) => random(30, 18, seed)),
];

function range(from: number, to: number): number[] {
  return Array.from({ length: to - from + 1 }, (_, i) => from + i);
}

type Game = (typeof GAMES)[number];

async function playOut(game: Game) {
  let state: GameState = loadScenario({ ...game.scenario, seed: game.seed }, game.map, rules);
  state = startExploration(setController(setController(state, "p1", "ai"), "p2", "ai"), rules);
  const built: Record<string, number> = {};
  let founded = 0;
  let captured = 0;
  const rail = { rides: 0, cuts: 0, repairs: 0, lines: 0 };
  while (state.winnerId === null && state.turn <= MAX_TURNS) {
    const action = nextAiAction(state, rules);
    const result = applyAction(state, rules, action);
    if (!result.ok) throw new Error(`${game.scenario.id} seed ${game.seed}: ${action.type} rejected: ${result.rejection.reason}`);
    for (const e of result.events) {
      if (e.type === "unitProduced") built[e.unitTypeId] = (built[e.unitTypeId] ?? 0) + 1;
      if (e.type === "buildingBuilt") built[e.buildingId] = (built[e.buildingId] ?? 0) + 1;
      if (e.type === "cityFounded") founded++;
      if (e.type === "cityCaptured") captured++;
      if (e.type === "railSabotaged") rail.cuts++;
      if (e.type === "railRepaired") rail.repairs++;
      if (e.type === "projectCompleted") rail.lines++;
    }
    if (action.type === "railMove") rail.rides++;
    state = result.state;
    // Vitest's worker has to answer its host now and then.
    if (action.type === "endTurn") await new Promise((resolve) => setImmediate(resolve));
  }
  const cities = (p: string) => Object.values(state.cities).filter((c) => c.ownerId === p).length;
  return {
    scenario: game.label,
    seed: game.seed,
    winner: state.winnerId ?? "none",
    condition: state.victoryCondition ?? "-",
    turn: state.turn,
    cities: `${cities("p1")}:${cities("p2")}`,
    founded,
    captured,
    wonders: Object.keys(state.wonders).length,
    citizens: Object.values(state.cities).reduce((sum, c) => sum + c.population, 0) / Object.keys(state.cities).length,
    gold: `${state.treasury.p1}:${state.treasury.p2}`,
    built,
    rail,
  };
}

/** Plays every PARTS-th game, starting with `part`. */
export function balancePart(part: number): void {
  describe.runIf(import.meta.env.MODE === "balance")(`balance report, part ${part}`, () => {
    it("plays AI against AI", async () => {
      const rows = [];
      for (const game of GAMES.filter((_, i) => i % PARTS === part)) rows.push(await playOut(game));
      mkdirSync(OUT_DIR, { recursive: true });
      writeFileSync(join(OUT_DIR, `part${part}.json`), JSON.stringify(rows));
    }, 600_000);
  });
}
