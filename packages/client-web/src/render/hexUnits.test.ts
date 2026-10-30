import { describe, expect, it } from "vitest";
import { loadScenario, offsetToHex, unitsAt, type MapDefinition, type ScenarioDefinition } from "@empire/engine";
import testMap from "@empire/data/maps/test-map.json";
import testScenario from "@empire/data/scenarios/test-scenario.json";
import { rules } from "../game/content";

/** The capacity test scenario has the crowded stacks these tests need. */
const initialState = loadScenario(testScenario as unknown as ScenarioDefinition, testMap as unknown as MapDefinition, rules);
import { layoutHexUnits, unitAtPoint } from "./hexUnits";
import { hexCorners, hexToPixel } from "./layout";

const crowded = offsetToHex({ col: 3, row: 3 }); // six infantry
const empty = offsetToHex({ col: 0, row: 0 });

describe("unitAtPoint", () => {
  it("finds every unit at the center of its drawn box", () => {
    const center = hexToPixel(crowded);
    const boxes = layoutHexUnits(initialState, rules, crowded);
    expect(boxes).toHaveLength(6);
    for (const b of boxes) {
      const p = { x: center.x + b.x + b.width / 2, y: center.y + b.y + b.height / 2 };
      expect(unitAtPoint(initialState, rules, p)).toBe(b.id);
    }
  });

  it("returns null for empty parts of an occupied hex and for empty hexes", () => {
    const corner = hexCorners(hexToPixel(crowded))[5]!; // top corner
    const nearTop = { x: corner.x, y: corner.y + 2 };
    expect(unitAtPoint(initialState, rules, nearTop)).toBeNull();
    expect(unitAtPoint(initialState, rules, hexToPixel(empty))).toBeNull();
  });

  it("only returns units that stand on the clicked hex", () => {
    const ids = new Set(unitsAt(initialState, crowded).map((u) => u.id));
    const center = hexToPixel(crowded);
    for (const b of layoutHexUnits(initialState, rules, crowded)) {
      expect(ids.has(unitAtPoint(initialState, rules, { x: center.x + b.x + 1, y: center.y + b.y + 1 })!)).toBe(true);
    }
  });
});
