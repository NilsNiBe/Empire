import { describe, expect, it } from "vitest";
import testMap from "@empire/data/maps/test-map.json";
import testScenario from "@empire/data/scenarios/test-scenario.json";
import { setDifficulty } from "./difficulty";
import { effectTotal } from "./effects";
import type { MapDefinition } from "./map";
import { loadScenario, type ScenarioDefinition } from "./scenario";
import { setController } from "./state";
import { testRules as rules } from "./testing";

const start = setController(
  loadScenario(testScenario as unknown as ScenarioDefinition, testMap as unknown as MapDefinition, rules),
  "p2",
  "ai",
);

describe("difficulty", () => {
  it("changes only the numbers of computer players", () => {
    const base = { p1: effectTotal(start, rules, "p1", "cityProduction"), p2: effectTotal(start, rules, "p2", "cityProduction") };
    const hard = setDifficulty(start, rules, "hard");
    expect(effectTotal(hard, rules, "p1", "cityProduction")).toBe(base.p1);
    expect(effectTotal(hard, rules, "p2", "cityProduction")).toBe(base.p2 + 1);
    expect(effectTotal(setDifficulty(start, rules, "easy"), rules, "p2", "cityProduction")).toBe(base.p2 - 1);
  });

  it("rejects unknown levels", () => {
    expect(() => setDifficulty(start, rules, "nightmare")).toThrow(/Unknown difficulty/);
  });
});
