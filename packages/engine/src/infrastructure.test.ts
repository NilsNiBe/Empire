import { describe, expect, it } from "vitest";
import testMap from "@empire/data/maps/test-map.json";
import testScenario from "@empire/data/scenarios/test-scenario.json";
import { applyAction, type Action, type GameEvent } from "./actions";
import { treasury } from "./economy";
import { hexKey } from "./hex";
import { planRailProject } from "./infrastructure";
import type { MapDefinition } from "./map";
import { railNetworkFrom } from "./rail";
import { loadScenario, type ScenarioDefinition } from "./scenario";
import type { GameState } from "./state";
import { testRules as rules } from "./testing";

const start = loadScenario(testScenario as unknown as ScenarioDefinition, testMap as unknown as MapDefinition, rules);
const ROUND: Action[] = [{ type: "endTurn" }, { type: "endTurn" }];

function play(state: GameState, actions: readonly Action[]): { state: GameState; events: GameEvent[] } {
  const events: GameEvent[] = [];
  for (const action of actions) {
    const result = applyAction(state, rules, action);
    if (!result.ok) throw new Error(`Rejected ${action.type}: ${result.rejection.reason}`);
    state = result.state;
    events.push(...result.events);
  }
  return { state, events };
}

/** Red founds Northgate (c5) with its settlers, away from the railway. */
const withNorthgate = play(start, [{ type: "foundCity", unitId: "u32", name: "Northgate" }]).state;

describe("railway projects (design doc 10.2)", () => {
  it("plans the cheapest route and reuses existing track", () => {
    expect(planRailProject(start, rules, "c1", "c2")).toEqual({ ok: false, reason: "already-connected" });
    const plan = planRailProject(withNorthgate, rules, "c1", "c5");
    if ("reason" in plan) throw new Error(plan.reason);
    expect(plan.newSegments).toBeGreaterThan(0);
    expect(plan.goldCost).toBeGreaterThanOrEqual(plan.newSegments * rules.economy.railGoldPerMoveCost);
    expect(plan.turns).toBe(Math.ceil(plan.newSegments / rules.economy.railSegmentsPerTurn));
    expect(planRailProject(withNorthgate, rules, "c1", "c3")).toEqual({ ok: false, reason: "not-your-city" });
  });

  it("lays track turn by turn, pays for it and completes", () => {
    const plan = planRailProject(withNorthgate, rules, "c1", "c5");
    if ("reason" in plan) throw new Error(plan.reason);
    let { state } = play(withNorthgate, [{ type: "startRailProject", fromCityId: "c1", toCityId: "c5" }]);
    const goldBefore = treasury(state, "p1");
    const events: GameEvent[] = [];
    for (let round = 0; round < plan.turns; round++) {
      const result = play(state, ROUND);
      state = result.state;
      events.push(...result.events);
    }
    expect(events).toContainEqual({ type: "projectCompleted", projectId: "p1" });
    expect(state.projects).toEqual({});
    const network = railNetworkFrom(state, "p1", state.cities.c1!.hex);
    expect(network.has(hexKey(state.cities.c5!.hex))).toBe(true);
    // Spent exactly the planned cost on top of the normal budget.
    const built = events.filter((e) => e.type === "railBuilt").reduce((sum, e) => sum + e.gold, 0);
    expect(built).toBe(plan.goldCost);
    expect(treasury(state, "p1")).toBeLessThan(goldBefore + 10 * plan.turns);
  });

  it("waits when the treasury cannot pay", () => {
    const broke = { ...withNorthgate, treasury: { ...withNorthgate.treasury, p1: -50 } };
    const { state } = play(broke, [{ type: "startRailProject", fromCityId: "c1", toCityId: "c5" }]);
    const result = play(state, ROUND);
    expect(result.events).toContainEqual({ type: "projectStalled", projectId: "p1", cause: "no-gold" });
  });

  it("limits the number of running projects", () => {
    const project = (id: string) => ({ id, ownerId: "p1", fromCityId: "c1", toCityId: "c5", path: [] });
    const busy = { ...withNorthgate, projects: { p8: project("p8"), p9: project("p9") } };
    expect(applyAction(busy, rules, { type: "startRailProject", fromCityId: "c1", toCityId: "c5" })).toMatchObject({
      rejection: { reason: "too-many-projects", max: 2 },
    });
  });
});

describe("city governors", () => {
  it("chooses production when switched on and after every finished unit", () => {
    let { state } = play(start, [{ type: "setGovernor", cityId: "c2", on: true }]);
    const first = state.cities.c2!.producing;
    expect(first).not.toBeNull();
    // Westford makes 6 per turn: the first unit or building is done within two rounds and the governor picks again.
    const result = play(state, [...ROUND, ...ROUND]);
    state = result.state;
    expect(result.events.some((e) => (e.type === "unitProduced" || e.type === "buildingBuilt") && e.cityId === "c2")).toBe(true);
    expect(state.cities.c2!.producing).not.toBeNull();
    expect(applyAction(start, rules, { type: "setGovernor", cityId: "c3", on: true })).toMatchObject({
      rejection: { reason: "not-your-city" },
    });
  });
});
