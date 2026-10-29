import { describe, expect, it } from "vitest";
import combatRules from "@empire/data/combat.json";
import cityRules from "@empire/data/cities.json";
import technologyRules from "@empire/data/technologies.json";
import terrainRules from "@empire/data/terrain.json";
import unitRules from "@empire/data/units.json";
import testMap from "@empire/data/maps/test-map.json";
import testScenario from "@empire/data/scenarios/test-scenario.json";
import { applyAction, type Action, type GameEvent } from "./actions";
import type { MapDefinition } from "./map";
import { loadScenario, type ScenarioDefinition } from "./scenario";
import type { GameRules, GameState } from "./state";
import {
  availableTechs,
  canBuildUnit,
  researchOf,
  researchPerTurn,
  turnsToResearch,
  validateTechnologyRules,
} from "./technology";

const rules: GameRules = {
  terrain: terrainRules,
  units: unitRules,
  combat: combatRules,
  cities: cityRules,
  technologies: technologyRules,
};
const scenario = testScenario as unknown as ScenarioDefinition;
const start = loadScenario(scenario, testMap as unknown as MapDefinition, rules);
const ROUND: Action[] = [{ type: "endTurn" }, { type: "endTurn" }];

function play(state: GameState, actions: readonly Action[]): { state: GameState; events: GameEvent[] } {
  const events: GameEvent[] = [];
  for (const action of actions) {
    const result = applyAction(state, rules, action);
    if (!result.ok) throw new Error(`Rejected: ${result.rejection.reason}`);
    state = result.state;
    events.push(...result.events);
  }
  return { state, events };
}

describe("technology data", () => {
  it("is consistent with the unit types", () => {
    expect(validateTechnologyRules(rules)).toEqual([]);
    const broken: GameRules = {
      ...rules,
      technologies: { technologies: [{ id: "x", name: "X", cost: 0, requires: ["y"], unlocks: ["dragon"] }] },
    };
    expect(validateTechnologyRules(broken)).toEqual([
      "x: cost must be positive",
      'x: unknown prerequisite "y"',
      'x: unknown unit type "dragon"',
    ]);
  });
});

describe("research", () => {
  it("collects base research per city and more in the capital", () => {
    // Redhold (capital) 2 + 2, Westford 2.
    expect(researchPerTurn(start, rules, "p1")).toBe(6);
  });

  it("offers only technologies whose prerequisites are known", () => {
    expect(availableTechs(start, rules, "p1").map((t) => t.id)).toEqual(["ballistics", "motorization"]);
    const rejected = applyAction(start, rules, { type: "setResearch", techId: "heavy_armor" });
    expect(rejected).toMatchObject({ ok: false, rejection: { reason: "prerequisites-missing", missing: ["motorization"] } });
    expect(applyAction(start, rules, { type: "setResearch", techId: "magic" })).toMatchObject({
      rejection: { reason: "unknown-tech" },
    });
  });

  it("completes a technology at the start of the owner's turn and unlocks units", () => {
    let { state } = play(start, [{ type: "setResearch", techId: "motorization" }]);
    expect(turnsToResearch(state, rules, "p1")).toBe(4);
    expect(canBuildUnit(state, rules, "p1", "tank")).toBe(false);
    expect(applyAction(state, rules, { type: "setProduction", cityId: "c1", unitTypeId: "tank" })).toMatchObject({
      rejection: { reason: "tech-missing", techId: "motorization" },
    });

    // Red's turns 2, 3 and 4 bring 18 points; turn 5 completes 24 with 6 left over.
    state = play(state, [...ROUND, ...ROUND, ...ROUND]).state;
    expect(researchOf(state, "p1")).toEqual({ known: [], current: "motorization", progress: 18 });
    const done = play(state, ROUND);
    expect(done.events).toContainEqual({ type: "techResearched", playerId: "p1", techId: "motorization" });
    expect(researchOf(done.state, "p1")).toEqual({ known: ["motorization"], current: null, progress: 0 });
    expect(canBuildUnit(done.state, rules, "p1", "tank")).toBe(true);
    expect(applyAction(done.state, rules, { type: "setResearch", techId: "motorization" })).toMatchObject({
      rejection: { reason: "already-known" },
    });
  });

  it("keeps collecting while idle and lets scenarios grant technologies", () => {
    const { state } = play(start, ROUND);
    expect(researchOf(state, "p1").progress).toBe(6);
    const advanced = loadScenario(
      { ...scenario, players: scenario.players.map((p) => ({ ...p, technologies: ["motorization"] })) },
      testMap as unknown as MapDefinition,
      rules,
    );
    expect(canBuildUnit(advanced, rules, "p2", "tank")).toBe(true);
  });
});
