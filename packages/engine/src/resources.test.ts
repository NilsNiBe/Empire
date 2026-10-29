import { describe, expect, it } from "vitest";
import testMap from "@empire/data/maps/test-map.json";
import testScenario from "@empire/data/scenarios/test-scenario.json";
import { applyAction } from "./actions";
import { offsetToHex, type Hex } from "./hex";
import { loadMap, type MapDefinition } from "./map";
import { accessibleResources, luxuryCount, missingResources } from "./resources";
import { loadScenario, type ScenarioDefinition } from "./scenario";
import { createGameState, placeUnit, type GameState } from "./state";
import { testRules as rules } from "./testing";

const scenario = testScenario as unknown as ScenarioDefinition;
const mapDef = testMap as unknown as MapDefinition;
const start = loadScenario(scenario, mapDef, rules);
const col = (c: number) => offsetToHex({ col: c, row: 0 });

/** One row: Red city at col 0, oil at col 1 and col 7, iron at col 3. */
function row(): GameState {
  const map = loadMap(
    {
      id: "row",
      name: "Row",
      width: 9,
      height: 1,
      rows: ["C........"],
      rivers: [],
      resources: [
        { at: [1, 0], id: "oil" },
        { at: [3, 0], id: "iron" },
        { at: [7, 0], id: "oil" },
      ],
    },
    rules.terrain,
  );
  const state = createGameState(map, [
    { id: "p1", name: "Red" },
    { id: "p2", name: "Blue" },
  ]);
  return {
    ...state,
    cities: {
      c1: {
        id: "c1",
        name: "A",
        ownerId: "p1",
        hex: col(0),
        capital: true,
        provinceSeat: false,
        originalOwnerId: "p1",
        loyalty: 100,
        culture: 0,
        crisisTurns: 0,
        governor: false,
        producing: null,
        progress: 0,
      },
    },
    research: { p1: { known: ["motorization", "heavy_armor"], current: null, progress: 0 } },
  };
}

function withEnemyOn(state: GameState, h: Hex): GameState {
  return placeUnit(state, rules, { ownerId: "p2", typeId: "infantry", hex: h });
}

describe("resources (design doc 10.3)", () => {
  it("counts deposits next to a city or inside the supply network", () => {
    expect([...accessibleResources(row(), rules, "p1")].sort()).toEqual(["iron", "oil"]);
  });

  it("loses a deposit held by enemy units", () => {
    // Iron at col 3 is lost while an enemy stands on it; oil next to the city stays.
    expect([...accessibleResources(withEnemyOn(row(), col(3)), rules, "p1")].sort()).toEqual(["oil"]);
  });

  it("blocks units whose resources are missing, with the reason", () => {
    const noIron = withEnemyOn(row(), col(3));
    expect(missingResources(noIron, rules, "p1", "heavy_tank")).toEqual(["iron"]);
    expect(missingResources(noIron, rules, "p1", "tank")).toEqual([]);
    expect(applyAction(noIron, rules, { type: "setProduction", cityId: "c1", unitTypeId: "heavy_tank" })).toMatchObject({
      rejection: { reason: "resource-missing", missing: ["iron"] },
    });
    expect(applyAction(noIron, rules, { type: "setProduction", cityId: "c1", unitTypeId: "tank" })).toMatchObject({ ok: true });
  });

  it("gives both sides of the test scenario their strategic resources and one luxury each", () => {
    for (const player of ["p1", "p2"]) {
      expect(missingResources(start, rules, player, "cavalry")).toEqual([]);
      expect(luxuryCount(start, rules, player)).toBe(1);
    }
  });

  it("rejects unknown resources on a map", () => {
    const bad = { ...mapDef, resources: [{ at: [0, 0] as const, id: "unobtainium" }] };
    expect(() => loadScenario(scenario, bad, rules)).toThrow(/Unknown resource "unobtainium"/);
  });
});
