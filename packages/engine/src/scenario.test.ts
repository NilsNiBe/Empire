import { describe, expect, it } from "vitest";
import combatRules from "@empire/data/combat.json";
import cityRules from "@empire/data/cities.json";
import technologyRules from "@empire/data/technologies.json";
import terrainRules from "@empire/data/terrain.json";
import unitRules from "@empire/data/units.json";
import testMap from "@empire/data/maps/test-map.json";
import testScenario from "@empire/data/scenarios/test-scenario.json";
import { offsetToHex } from "./hex";
import type { MapDefinition } from "./map";
import { loadScenario, type ScenarioDefinition } from "./scenario";
import { usedSpace, type GameRules } from "./state";

const rules: GameRules = { terrain: terrainRules, units: unitRules, combat: combatRules, cities: cityRules, technologies: technologyRules };
const mapDef = testMap as unknown as MapDefinition;
const scenario = testScenario as unknown as ScenarioDefinition;

describe("loadScenario", () => {
  it("loads the test scenario with all units", () => {
    const state = loadScenario(scenario, mapDef, rules);
    expect(Object.keys(state.units)).toHaveLength(scenario.units.length);
    expect(state.players.map((p) => p.id)).toEqual(["p1", "p2"]);
  });

  it("contains the design doc example hex (11/12) and full hexes", () => {
    const state = loadScenario(scenario, mapDef, rules);
    expect(usedSpace(state, rules, offsetToHex({ col: 3, row: 1 }))).toBe(11);
    expect(usedSpace(state, rules, offsetToHex({ col: 4, row: 2 }))).toBe(12);
    expect(usedSpace(state, rules, offsetToHex({ col: 3, row: 3 }))).toBe(12);
  });

  it("keeps only rule fields of players in the state", () => {
    const state = loadScenario(scenario, mapDef, rules);
    expect(state.players[0]).toEqual({ id: "p1", name: "Red" });
  });

  it("rejects a mismatching map and overfilled hexes", () => {
    expect(() => loadScenario({ ...scenario, mapId: "other" }, mapDef, rules)).toThrow(/needs map/);
    const overfull: ScenarioDefinition = {
      ...scenario,
      units: [
        { ownerId: "p1", typeId: "heavy_tank", at: [0, 0] },
        { ownerId: "p1", typeId: "heavy_tank", at: [0, 0] },
        { ownerId: "p1", typeId: "infantry", at: [0, 0] },
      ],
    };
    expect(() => loadScenario(overfull, mapDef, rules)).toThrow(/no-space/);
  });

  it("rejects duplicate player ids", () => {
    const dup = { ...scenario, players: [scenario.players[0]!, scenario.players[0]!] };
    expect(() => loadScenario(dup, mapDef, rules)).toThrow(/Duplicate player/);
  });
});
