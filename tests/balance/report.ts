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
const MAX_TURNS = 250;
/** Output folder, shared with scripts/balance.mjs. */
const OUT_DIR = join(import.meta.dirname, "../../node_modules/.cache/balance");

const def = (scenario: unknown, map: unknown) => ({ scenario: scenario as ScenarioDefinition, map: map as MapDefinition });
const { players } = twinRiversScenario as unknown as ScenarioDefinition;
const random = (width: number, height: number, seed: number, sides = players, label = `random-${width}x${height}`, sea?: "lakes" | "islands") => ({
  ...generateScenario({ width, height, seed, ...(sea ? { sea } : {}) }, sides),
  seed,
  label,
});
const CIVILIZATIONS = rules.civilizations.civilizations.map((c) => c.id);
const sidesOf = (civilizationIds: readonly string[]) => civilizationIds.map((civilizationId, i) => ({ id: `p${i + 1}`, name: `P${i + 1}`, civilizationId }));
/** Every civilization against every other, once on each side. */
const DUELS = CIVILIZATIONS.flatMap((a) => CIVILIZATIONS.filter((b) => b !== a).map((b) => [a, b]));
/** BALANCE_ONLY=<label> plays one group, the duels of the civilizations then with more seeds. */
const ONLY = process.env.BALANCE_ONLY;
const ALL_GAMES = [
  ...range(1, 40).map((seed) => ({ ...def(twinRiversScenario, twinRiversMap), seed, label: "twin-rivers" })),
  ...range(1, 10).map((seed) => ({ ...def(testScenario, testMap), seed, label: "test-scenario" })),
  ...range(1, 24).map((seed) => random(18, 12, seed)),
  ...range(1, 24).map((seed) => random(24, 16, seed)),
  ...range(1, 10).map((seed) => random(30, 18, seed)),
  ...DUELS.flatMap((duel, i) => range(1, ONLY ? 5 : 2).map((n) => random(18, 12, 100 * n + i, sidesOf(duel), "civilizations"))),
  ...range(1, 12).map((seed) => random(24, 16, seed, players, "lakes", "lakes")),
  ...range(1, 12).map((seed) => random(24, 16, seed, players, "islands", "islands")),
  ...range(1, 8).map((seed) => random(30, 18, seed, sidesOf(range(0, 3).map((i) => CIVILIZATIONS[(seed + i) % CIVILIZATIONS.length]!)), "four-players")),
];
const GAMES = ALL_GAMES.filter((g) => !ONLY || g.label === ONLY);

function range(from: number, to: number): number[] {
  return Array.from({ length: to - from + 1 }, (_, i) => from + i);
}

type Game = (typeof GAMES)[number];

async function playOut(game: Game) {
  let state: GameState = loadScenario({ ...game.scenario, seed: game.seed }, game.map, rules);
  state = startExploration(state.players.reduce((s, p) => setController(s, p.id, "ai"), state), rules);
  const built: Record<string, number> = {};
  let founded = 0;
  let captured = 0;
  const rail = { rides: 0, cuts: 0, repairs: 0, lines: 0 };
  /** Turn in which the first player reached each age. */
  const ages: Record<number, number> = {};
  while (state.winnerId === null && state.turn <= MAX_TURNS) {
    const action = nextAiAction(state, rules);
    const result = applyAction(state, rules, action);
    if (!result.ok) throw new Error(`${game.scenario.id} seed ${game.seed}: ${action.type} rejected: ${result.rejection.reason}`);
    for (const e of result.events) {
      if (e.type === "unitProduced") built[e.unitTypeId] = (built[e.unitTypeId] ?? 0) + 1;
      if (e.type === "buildingBuilt") built[e.buildingId] = (built[e.buildingId] ?? 0) + 1;
      if (e.type === "unitUpgraded") built[`${e.toTypeId}*`] = (built[`${e.toTypeId}*`] ?? 0) + 1;
      if (e.type === "epochReached") ages[e.epoch] ??= state.turn;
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
    people: state.players.find((p) => p.id === state.winnerId)?.civilizationId ?? "none",
    condition: state.victoryCondition ?? "-",
    turn: state.turn,
    cities: state.players.map((p) => cities(p.id)).join(":"),
    founded,
    captured,
    wonders: Object.keys(state.wonders).length,
    citizens: Object.values(state.cities).reduce((sum, c) => sum + c.population, 0) / Object.keys(state.cities).length,
    gold: state.players.map((p) => state.treasury[p.id]).join(":"),
    built,
    rail,
    ages,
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
