import { describe, expect, it } from "vitest";
import testMap from "@empire/data/maps/test-map.json";
import testScenario from "@empire/data/scenarios/test-scenario.json";
import { applyAction, type Action, type GameEvent } from "./actions";
import type { MapDefinition } from "./map";
import { loadScenario, type ScenarioDefinition } from "./scenario";
import type { GameRules, GameState } from "./state";
import {
  availableTechs,
  canBuildUnit,
  getTechnology,
  missingTechs,
  researchOf,
  researchPath,
  researchPerTurn,
  turnsToResearch,
  validateTechnologyRules,
} from "./technology";
import { testRules } from "./testing";

const rules = testRules;
const scenario = testScenario as unknown as ScenarioDefinition;
const start = loadScenario(scenario, testMap as unknown as MapDefinition, rules);
const ROUND: Action[] = [{ type: "endTurn" }, { type: "endTurn" }];

/** Red knows exactly these technologies. */
const knowing = (known: readonly string[]): GameState => ({ ...start, research: { ...start.research, p1: { known, current: null, progress: 0 } } });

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
      technologies: { epochs: ["Test"], technologies: [{ id: "x", name: "X", epoch: 1, cost: 0, requires: ["y"], unlocks: ["dragon"] }] },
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
    const beginner = knowing([]);
    expect(availableTechs(beginner, rules, "p1").map((t) => t.id)).toEqual(["agriculture", "archery", "mysticism", "masonry"]);
    const rejected = applyAction(start, rules, { type: "setResearch", techId: "heavy_armor" });
    expect(rejected).toMatchObject({ ok: false, rejection: { reason: "prerequisites-missing", missing: ["motorization"] } });
    expect(applyAction(start, rules, { type: "setResearch", techId: "magic" })).toMatchObject({
      rejection: { reason: "unknown-tech" },
    });
  });

  it("completes a technology at the start of the owner's turn and unlocks units", () => {
    let { state } = play(knowing([]), [{ type: "setResearch", techId: "archery" }]);
    expect(turnsToResearch(state, rules, "p1")).toBe(2);
    expect(canBuildUnit(state, rules, "p1", "archers")).toBe(false);
    expect(applyAction(state, rules, { type: "setProduction", cityId: "c1", unitTypeId: "archers" })).toMatchObject({
      rejection: { reason: "tech-missing", techId: "archery" },
    });

    // Red's turn 2 brings 6 points; turn 3 completes 10 with 2 left over.
    state = play(state, ROUND).state;
    expect(researchOf(state, "p1")).toEqual({ known: [], current: "archery", progress: 6 });
    const done = play(state, ROUND);
    expect(done.events).toContainEqual({ type: "techResearched", playerId: "p1", techId: "archery" });
    // Still the Stone Age.
    expect(done.events.some((e) => e.type === "epochReached")).toBe(false);
    expect(researchOf(done.state, "p1")).toEqual({ known: ["archery"], current: null, progress: 2 });
    expect(canBuildUnit(done.state, rules, "p1", "archers")).toBe(true);
    expect(applyAction(done.state, rules, { type: "setResearch", techId: "archery" })).toMatchObject({
      rejection: { reason: "already-known" },
    });
  });

  it("opens a new age with its first technology", () => {
    const cost = getTechnology(rules, "writing")!.cost;
    const almost = (known: string[]) => ({ ...start, research: { ...start.research, p1: { known, current: "writing", progress: cost } } });
    expect(play(almost(["agriculture", "pottery"]), ROUND).events).toContainEqual({ type: "epochReached", playerId: "p1", epoch: 2 });
    expect(play(almost(["agriculture", "pottery", "bronze_working"]), ROUND).events.some((e) => e.type === "epochReached")).toBe(false);
  });

  it("leads from the Stone Age through every age to space, without looking back", () => {
    const { technologies, epochs } = rules.technologies;
    const epochOf = (id: string) => getTechnology(rules, id)!.epoch;
    for (const t of technologies) for (const r of t.requires) expect(epochOf(r), `${r} before ${t.id}`).toBeLessThanOrEqual(t.epoch);
    const path = researchPath(knowing([]), rules, "p1", rules.diplomacy.scienceVictoryTech);
    expect([...new Set(path.map((t) => t.epoch))].sort()).toEqual(epochs.map((_, i) => i + 1));
  });

  it("lists everything still missing on the way to a technology", () => {
    const ids = (known: string[]) => missingTechs(knowing(known), rules, "p1", "writing").map((t) => t.id);
    expect(ids([])).toEqual(["writing", "pottery", "agriculture"]);
    expect(ids(["agriculture"])).toEqual(["writing", "pottery"]);
    expect(ids(["agriculture", "pottery", "writing"])).toEqual([]);
  });

  it("works towards a goal step by step and stops there", () => {
    let { state } = play(knowing([]), [{ type: "setResearchGoal", techId: "writing" }]);
    expect(researchOf(state, "p1")).toMatchObject({ current: "agriculture", goal: "writing" });
    const learned: string[] = [];
    while (researchOf(state, "p1").goal) {
      const round = play(state, ROUND);
      learned.push(...round.events.flatMap((e) => (e.type === "techResearched" && e.playerId === "p1" ? [e.techId] : [])));
      state = round.state;
    }
    expect(learned).toEqual(["agriculture", "pottery", "writing"]);
    expect(researchOf(state, "p1").current).toBeNull();
  });

  it("keeps the current research if it lies on the way, and drops the goal for a direct choice", () => {
    const masonry = play(knowing([]), [{ type: "setResearch", techId: "masonry" }, { type: "setResearchGoal", techId: "mathematics" }]).state;
    expect(researchOf(masonry, "p1")).toMatchObject({ current: "masonry", goal: "mathematics" });
    const direct = play(masonry, [{ type: "setResearch", techId: "mysticism" }]).state;
    expect(researchOf(direct, "p1")).toEqual({ known: [], current: "mysticism", progress: 0 });
    expect(applyAction(start, rules, { type: "setResearchGoal", techId: "magic" })).toMatchObject({ rejection: { reason: "unknown-tech" } });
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
