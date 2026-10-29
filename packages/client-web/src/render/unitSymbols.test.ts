import { describe, expect, it } from "vitest";
import unitRules from "@empire/data/units.json";
import { unitSymbolShapes, type SymbolShape } from "./unitSymbols";

function bounds(shape: SymbolShape): { minX: number; maxX: number; minY: number; maxY: number } {
  switch (shape.kind) {
    case "line": {
      const xs = shape.points.map((p) => p.x);
      const ys = shape.points.map((p) => p.y);
      return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
    }
    case "dot":
      return { minX: shape.cx - shape.r, maxX: shape.cx + shape.r, minY: shape.cy - shape.r, maxY: shape.cy + shape.r };
    case "ring":
      return { minX: shape.cx - shape.rx, maxX: shape.cx + shape.rx, minY: shape.cy - shape.ry, maxY: shape.cy + shape.ry };
  }
}

describe("unitSymbolShapes", () => {
  it("has a symbol for every unit type, drawn inside the unit rectangle", () => {
    const [x, y, w, h] = [10, 20, 30, 20];
    for (const type of unitRules.unitTypes) {
      const shapes = unitSymbolShapes(type.id, x, y, w, h);
      expect(shapes.length, type.id).toBeGreaterThan(0);
      for (const s of shapes) {
        const b = bounds(s);
        expect(b.minX).toBeGreaterThanOrEqual(x);
        expect(b.maxX).toBeLessThanOrEqual(x + w);
        expect(b.minY).toBeGreaterThanOrEqual(y);
        expect(b.maxY).toBeLessThanOrEqual(y + h);
      }
    }
  });

  it("returns no shapes for unknown types", () => {
    expect(unitSymbolShapes("zeppelin", 0, 0, 10, 10)).toEqual([]);
  });
});
