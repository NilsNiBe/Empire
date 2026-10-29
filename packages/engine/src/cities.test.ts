import { describe, expect, it } from "vitest";
import combatRules from "@empire/data/combat.json";
import cityRules from "@empire/data/cities.json";
import technologyRules from "@empire/data/technologies.json";
import terrainRules from "@empire/data/terrain.json";
import unitRules from "@empire/data/units.json";
import testMap from "@empire/data/maps/test-map.json";
import testScenario from "@empire/data/scenarios/test-scenario.json";
import { applyAction } from "./actions";
import { addCity, cityAt, type City } from "./cities";
import { offsetToHex, type Hex } from "./hex";
import type { MapDefinition } from "./map";
import { planMove } from "./movement";
import { loadScenario, type ScenarioDefinition } from "./scenario";
import type { GameRules, GameState } from "./state";

const rules: GameRules = { terrain: terrainRules, units: unitRules, combat: combatRules, cities: cityRules, technologies: technologyRules };
const mapDef = testMap as unknown as MapDefinition;
const scenario = testScenario as unknown as ScenarioDefinition;
const start = loadScenario(scenario, mapDef, rules);
const at = (col: number, row: number) => offsetToHex({ col, row });

/** Puts units somewhere else, for setting up a test situation. */
function teleport(state: GameState, unitIds: readonly string[], to: Hex): GameState {
  const units = { ...state.units };
  for (const id of unitIds) units[id] = { ...units[id]!, hex: to };
  return { ...state, units };
}

describe("cities in the test scenario", () => {
  it("loads every city with owner and capital", () => {
    expect(Object.values(start.cities).map((c) => [c.name, c.ownerId, c.capital])).toEqual([
      ["Redhold", "p1", true],
      ["Westford", "p1", false],
      ["Bluecrest", "p2", true],
      ["Eastmere", "p2", false],
    ]);
    expect(cityAt(start, at(13, 7))?.name).toBe("Bluecrest");
    expect(cityAt(start, at(12, 7))).toBeUndefined();
  });

  it("rejects cities that do not match the map or the players", () => {
    const withCities = (cities: ScenarioDefinition["cities"]) => () => loadScenario({ ...scenario, cities }, mapDef, rules);
    const all = scenario.cities;
    expect(withCities(all.slice(1))).toThrow(/City tile .* has no city/);
    expect(withCities([...all, { id: "c9", name: "X", ownerId: "p1", at: [0, 0] }])).toThrow(/not on a city tile/);
    expect(withCities([...all, { ...all[0]!, id: "c9" }])).toThrow(/Two cities/);
    expect(withCities(all.map((c) => (c.id === "c2" ? { ...c, capital: true } : c)))).toThrow(/already has a capital/);
    expect(withCities(all.map((c) => (c.id === "c2" ? { ...c, ownerId: "p7" } : c)))).toThrow(/Unknown player/);
  });

  it("rejects duplicate city ids", () => {
    const city: City = { ...start.cities.c1!, hex: at(6, 7) };
    expect(() => addCity(start, rules, city)).toThrow(/Duplicate city/);
  });
});

describe("capture by movement (design doc 6.5)", () => {
  it("a unit ending its move in an empty enemy city takes it", () => {
    // Red cavalry u15 next to Eastmere, on the same side of the river.
    const state = teleport(start, ["u15"], at(10, 2));
    const result = applyAction(state, rules, { type: "moveUnit", unitId: "u15", to: at(11, 2) });
    if (!result.ok) throw new Error(result.rejection.reason);
    expect(result.state.cities.c4?.ownerId).toBe("p1");
    expect(result.events).toEqual([
      { type: "cityCaptured", cityId: "c4", capital: false, previousOwnerId: "p2", newOwnerId: "p1" },
    ]);
    // Other cities are untouched.
    expect(result.state.cities.c3).toBe(start.cities.c3);
  });

  it("a group captures the city it moves into", () => {
    const state = teleport(start, ["u13", "u14"], at(10, 2));
    const result = applyAction(state, rules, { type: "moveGroup", unitIds: ["u13", "u14"], to: at(11, 2) });
    if (!result.ok) throw new Error(result.rejection.reason);
    expect(result.state.cities.c4?.ownerId).toBe("p1");
    expect(result.events).toHaveLength(1);
  });

  it("moving into an own city changes nothing", () => {
    const state = teleport(start, ["u15"], at(6, 6));
    const result = applyAction(state, rules, { type: "moveUnit", unitId: "u15", to: at(6, 7) });
    if (!result.ok) throw new Error(result.rejection.reason);
    expect(result.state.cities).toBe(state.cities);
    expect(result.events).toEqual([]);
  });

  it("defenders in the city block the capture", () => {
    const state = teleport(teleport(start, ["u15"], at(10, 2)), ["u16"], at(11, 2));
    const result = applyAction(state, rules, { type: "moveUnit", unitId: "u15", to: at(11, 2) });
    expect(result).toMatchObject({ ok: false, rejection: { reason: "enemy-occupied" } });
  });

  it("passing through an enemy city does not capture it", () => {
    // Red cavalry rides from west of Eastmere through it to the east.
    const state = teleport(start, ["u15"], at(10, 2));
    expect(planMove(state, rules, "u15", at(12, 2))).toMatchObject({ ok: true, path: [at(10, 2), at(11, 2), at(12, 2)] });
    const result = applyAction(state, rules, { type: "moveUnit", unitId: "u15", to: at(12, 2) });
    if (!result.ok) throw new Error(result.rejection.reason);
    expect(result.state.cities.c4?.ownerId).toBe("p2");
  });
});
