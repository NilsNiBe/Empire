import { describe, expect, it } from "vitest";
import testMap from "@empire/data/maps/test-map.json";
import testScenario from "@empire/data/scenarios/test-scenario.json";
import { applyAction, type Action, type GameEvent } from "./actions";
import { availableWonders, governmentOf, wondersOf } from "./civics";
import { effectParts } from "./effects";
import type { MapDefinition } from "./map";
import { loadScenario, type ScenarioDefinition } from "./scenario";
import type { GameState } from "./state";
import { canBuildUnit } from "./technology";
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

function knowing(state: GameState, techs: readonly string[]): GameState {
  return { ...state, research: { ...state.research, p1: { known: [...techs], current: null, progress: 0 } } };
}

describe("governments", () => {
  it("start as despotism and need their technology", () => {
    expect(governmentOf(start, rules, "p1").id).toBe("despotism");
    expect(applyAction(start, rules, { type: "setGovernment", governmentId: "monarchy" })).toMatchObject({
      rejection: { reason: "tech-missing", techId: "banking" },
    });
  });

  it("cost gold per city and bring their effects", () => {
    const { state } = play(knowing(start, ["banking"]), [{ type: "setGovernment", governmentId: "monarchy" }]);
    expect(governmentOf(state, rules, "p1").name).toBe("Monarchy");
    expect(state.treasury.p1).toBe(20 - 2 * rules.governments.changeCostPerCity);
    expect(effectParts(state, rules, "p1", "stability")).toEqual([{ source: "government", name: "Monarchy", amount: 5 }]);
  });
});

describe("wonders", () => {
  it("are built once, through city production, and serve their holder", () => {
    let state = play(start, [{ type: "setProduction", cityId: "c1", unitTypeId: "national_monument" }]).state;
    const events: GameEvent[] = [];
    for (let round = 0; round < 6 && !state.wonders.national_monument; round++) {
      const result = play(state, ROUND);
      state = result.state;
      events.push(...result.events);
    }
    expect(events).toContainEqual({ type: "wonderBuilt", wonderId: "national_monument", cityId: "c1" });
    expect(wondersOf(state, rules, "p1").map((w) => w.id)).toEqual(["national_monument"]);
    expect(state.cities.c1!.producing).toBeNull();
    expect(availableWonders(state, rules, "p2").map((w) => w.id)).not.toContain("national_monument");
    expect(applyAction(state, rules, { type: "setProduction", cityId: "c2", unitTypeId: "national_monument" })).toMatchObject({
      rejection: { reason: "wonder-built" },
    });
  });

  it("stops a city building a wonder that someone else finished first", () => {
    const racing = play(start, [{ type: "setProduction", cityId: "c2", unitTypeId: "great_library" }]).state;
    const lost = { ...racing, wonders: { great_library: { cityId: "c3" } } };
    const result = play(lost, ROUND);
    expect(result.events).toContainEqual({ type: "wonderLost", wonderId: "great_library", cityId: "c2" });
    expect(result.state.cities.c2!.producing).toBeNull();
  });
});

describe("civilizations", () => {
  it("give a trait and unique units only to their own players", () => {
    expect(effectParts(start, rules, "p2", "cityIncome")).toEqual([{ source: "civilization", name: "Valerians", amount: 2 }]);
    const trained = { known: ["elite_regiments"], current: null, progress: 0 };
    const state = { ...start, research: { p1: trained, p2: trained } };
    expect(canBuildUnit(state, rules, "p1", "grenadiers")).toBe(true);
    expect(canBuildUnit(state, rules, "p2", "grenadiers")).toBe(false);
    expect(canBuildUnit(state, rules, "p2", "hussars")).toBe(true);
  });
});
