import { describe, expect, it } from "vitest";
import terrainRules from "@empire/data/terrain.json";
import testMap from "@empire/data/maps/test-map.json";
import { offsetToHex } from "./hex";
import {
  edgeKey,
  getTile,
  hasRiverBetween,
  isOnMap,
  loadMap,
  MapValidationError,
  parseEdgeKey,
  type MapDefinition,
} from "./map";

const testMapDef = testMap as unknown as MapDefinition;

const tinyMap: MapDefinition = {
  id: "tiny",
  name: "Tiny",
  width: 3,
  height: 2,
  rows: [".fh", "msC"],
  rivers: [[[[0, 0], [1, 0]]]],
};

describe("loadMap", () => {
  it("loads the fixed test map with all seven terrain types", () => {
    const map = loadMap(testMapDef, terrainRules);
    expect(map.tiles).toHaveLength(15 * 10);
    const used = new Set(map.tiles.map((t) => t.terrainId));
    expect(used).toEqual(new Set(terrainRules.terrains.map((t) => t.id).filter((id) => id !== "unknown" && id !== "sea")));
  });

  it("places tiles at the authored offset positions", () => {
    const map = loadMap(tinyMap, terrainRules);
    expect(getTile(map, offsetToHex({ col: 1, row: 0 }))?.terrainId).toBe("forest");
    expect(getTile(map, offsetToHex({ col: 2, row: 1 }))?.terrainId).toBe("city");
  });

  it("produces JSON-serializable state", () => {
    const map = loadMap(testMapDef, terrainRules);
    expect(JSON.parse(JSON.stringify(map))).toEqual(map);
  });

  it("rejects unknown terrain symbols with position", () => {
    const bad = { ...tinyMap, rows: [".fh", "mXC"] };
    expect(() => loadMap(bad, terrainRules)).toThrow(/"X" at col 1, row 1/);
  });

  it("rejects wrong row count and row length", () => {
    expect(() => loadMap({ ...tinyMap, rows: [".fh"] }, terrainRules)).toThrow(MapValidationError);
    expect(() => loadMap({ ...tinyMap, rows: [".f", "msC"] }, terrainRules)).toThrow(MapValidationError);
  });

  it("rejects river edges between non-adjacent or off-map tiles", () => {
    expect(() => loadMap({ ...tinyMap, rivers: [[[[0, 0], [2, 0]]]] }, terrainRules)).toThrow(/adjacent/);
    expect(() => loadMap({ ...tinyMap, rivers: [[[[0, 0], [-1, 0]]]] }, terrainRules)).toThrow(/outside/);
  });
});

describe("map queries", () => {
  const map = loadMap(tinyMap, terrainRules);

  it("isOnMap / getTile handle out-of-bounds hexes", () => {
    const outside = offsetToHex({ col: 3, row: 0 });
    expect(isOnMap(map, outside)).toBe(false);
    expect(getTile(map, outside)).toBeUndefined();
  });

  it("hasRiverBetween is order-independent", () => {
    const a = offsetToHex({ col: 0, row: 0 });
    const b = offsetToHex({ col: 1, row: 0 });
    const c = offsetToHex({ col: 2, row: 0 });
    expect(hasRiverBetween(map, a, b)).toBe(true);
    expect(hasRiverBetween(map, b, a)).toBe(true);
    expect(hasRiverBetween(map, b, c)).toBe(false);
  });

  it("parseEdgeKey reverses edgeKey", () => {
    const a = offsetToHex({ col: 0, row: 0 });
    const b = offsetToHex({ col: 1, row: 0 });
    const [first, second] = parseEdgeKey(edgeKey(b, a));
    expect([first, second]).toContainEqual(a);
    expect([first, second]).toContainEqual(b);
  });

  it("test map river separates west and east along its whole length", () => {
    const full = loadMap(testMapDef, terrainRules);
    for (let row = 0; row < full.height; row++) {
      const west = offsetToHex({ col: 9, row });
      const east = offsetToHex({ col: 10, row });
      expect(hasRiverBetween(full, west, east)).toBe(true);
    }
  });
});
