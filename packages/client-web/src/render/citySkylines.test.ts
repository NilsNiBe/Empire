import { describe, expect, it } from "vitest";
import { rules } from "../game/content";
import { citySkyline } from "./citySkylines";

const AGES = rules.technologies.epochs.length;

describe("city skylines", () => {
  it("look different in every age and stay within a hex", () => {
    const pictures = Array.from({ length: AGES }, (_, i) => citySkyline(i + 1, rules.cities.maxPopulation));
    expect(new Set(pictures.map((p) => JSON.stringify(p))).size).toBe(AGES);
    for (const shape of pictures.flat()) {
      const points = shape.kind === "dot" ? [{ x: shape.cx - shape.r, y: shape.cy - shape.r }, { x: shape.cx + shape.r, y: shape.cy }] : shape.points;
      for (const p of points) {
        expect(Math.abs(p.x)).toBeLessThanOrEqual(17);
        expect(p.y).toBeGreaterThanOrEqual(-20);
        expect(p.y).toBeLessThanOrEqual(0);
      }
    }
  });

  it("grow with the citizens", () => {
    const sizes = [1, 3, 6, 9, 12].map((n) => citySkyline(2, n).length);
    expect([...sizes].sort((a, b) => a - b)).toEqual(sizes);
    expect(new Set(sizes).size).toBeGreaterThan(3);
  });
});
