import { describe, expect, it } from "vitest";
import testMap from "@empire/data/maps/test-map.json";
import testScenario from "@empire/data/scenarios/test-scenario.json";
import { cityProduction } from "./cities";
import { playerBudget } from "./economy";
import { effectParts } from "./effects";
import type { MapDefinition } from "./map";
import { railCapacity } from "./rail";
import { loadScenario, type ScenarioDefinition } from "./scenario";
import type { GameState } from "./state";
import { playerEpoch, researchPerTurn } from "./technology";
import { testRules as rules } from "./testing";

const start = loadScenario(testScenario as unknown as ScenarioDefinition, testMap as unknown as MapDefinition, rules);

function knowing(techs: readonly string[]): GameState {
  return { ...start, research: { ...start.research, p1: { known: [...techs], current: null, progress: 0 } } };
}

describe("technology effects and epochs", () => {
  it("names every bonus with its source", () => {
    expect(effectParts(knowing(["railway_engineering"]), rules, "p1", "railCapacity")).toEqual([
      { source: "technology", name: "Railway Engineering", amount: 6 },
    ]);
    expect(effectParts(start, rules, "p1", "railCapacity")).toEqual([]);
  });

  it("applies bonuses where the rules use them", () => {
    // Industrialization +1 production on top of the Ardenian trait +1.
    const advanced = knowing(["railway_engineering", "banking", "industrialization", "rocketry"]);
    expect(railCapacity(advanced, rules, "p1")).toBe(railCapacity(start, rules, "p1") + 6);
    expect(playerBudget(advanced, rules, "p1").net).toBe(playerBudget(start, rules, "p1").net + 2);
    expect(cityProduction(advanced, rules, advanced.cities.c1!).parts).toContainEqual({ source: "effects", amount: 2 });
    expect(researchPerTurn(advanced, rules, "p1")).toBe(researchPerTurn(start, rules, "p1") + 2);
  });

  it("reports the latest epoch reached", () => {
    expect(playerEpoch(start, rules, "p1")).toBe(1);
    expect(playerEpoch(knowing(["motorization"]), rules, "p1")).toBe(2);
    expect(playerEpoch(knowing(["banking", "radio"]), rules, "p1")).toBe(3);
  });
});
