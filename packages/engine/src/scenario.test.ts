import { describe, expect, it } from "vitest";
import testMap from "@empire/data/maps/test-map.json";
import testScenario from "@empire/data/scenarios/test-scenario.json";
import twinRiversMap from "@empire/data/maps/twin-rivers.json";
import twinRiversScenario from "@empire/data/scenarios/twin-rivers.json";
import { hexToOffset, offsetToHex } from "./hex";
import { getTile, hasRiverBetween, parseEdgeKey, type MapDefinition } from "./map";
import { loadScenario, type ScenarioDefinition } from "./scenario";
import { usedSpace } from "./state";
import { testRules } from "./testing";

const rules = testRules;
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
    expect(state.players[0]).toEqual({ id: "p1", name: "Red", civilizationId: "ardenians" });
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

describe("Twin Rivers (balanced default scenario)", () => {
  const twinMap = twinRiversMap as unknown as MapDefinition;
  const state = loadScenario(twinRiversScenario as unknown as ScenarioDefinition, twinMap, rules);
  const mirror = (col: number, row: number) => offsetToHex({ col: twinMap.width - 1 - col, row: twinMap.height - 1 - row });

  it("is point-symmetric in terrain, rivers and resources", () => {
    for (const tile of state.map.tiles) {
      const { col, row } = hexToOffset(tile.hex);
      expect(getTile(state.map, mirror(col, row))?.terrainId).toBe(tile.terrainId);
    }
    for (const key of Object.keys(state.map.riverEdges)) {
      const [a, b] = parseEdgeKey(key).map((h) => hexToOffset(h));
      expect(hasRiverBetween(state.map, mirror(a!.col, a!.row), mirror(b!.col, b!.row))).toBe(true);
    }
    const kinds = (p: string) =>
      Object.values(state.units)
        .filter((u) => u.ownerId === p)
        .map((u) => u.typeId)
        .sort();
    expect(kinds("p1")).toEqual(kinds("p2"));
    // Neither army nor cities at the start: everything grows from one group of settlers.
    expect(kinds("p1")).toEqual(["settlers"]);
    expect(state.cities).toEqual({});
  });
});
