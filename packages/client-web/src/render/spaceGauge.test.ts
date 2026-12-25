import { unitsAt } from "@empire/engine";
import { describe, expect, it } from "vitest";
import { DEFAULT_GAME, newGame, rules } from "../game/content";
import { HEX_SIZE } from "./layout";
import { gaugeSegments, spaceNeeded, spaceUse } from "./spaceGauge";

const start = newGame({ ...DEFAULT_GAME, map: "small", seed: 1 });
const capital = Object.values(start.cities).find((c) => c.capital && c.ownerId === "p1")!;

describe("space gauge", () => {
  it("reports used and free space of a hex", () => {
    // Two infantry units of 2 points each.
    expect(spaceUse(start, rules, capital.hex)).toEqual({ used: 4, capacity: 12, free: 8, full: false });
    expect(spaceNeeded(rules, unitsAt(start, capital.hex))).toBe(4);
  });

  it("calls a hex full when no unit type fits any more", () => {
    const tight = { ...rules, units: { ...rules.units, hexCapacity: 5 } };
    expect(spaceUse(start, tight, capital.hex)).toMatchObject({ free: 1, full: true });
  });

  it("has one segment per point inside the hex, for any capacity", () => {
    for (const capacity of [6, 10, 12, 15]) {
      const segments = gaugeSegments(capacity);
      expect(segments).toHaveLength(capacity);
      for (const p of segments.flat()) expect(Math.hypot(p.x, p.y)).toBeLessThan(HEX_SIZE);
      // Starts at the top and runs clockwise.
      expect(segments[0]![0]!.y).toBeLessThan(0);
      expect(segments[0]![1]!.x).toBeGreaterThan(0);
    }
  });
});
