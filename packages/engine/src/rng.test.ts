import { describe, expect, it } from "vitest";
import { nextRandom } from "./rng";

describe("nextRandom (Mulberry32)", () => {
  it("matches reference values, so ports can verify their implementation", () => {
    let state = 42;
    const values: number[] = [];
    for (let i = 0; i < 5; i++) {
      const r = nextRandom(state);
      values.push(r.value);
      state = r.state;
    }
    expect(values).toEqual([
      0.6011037519201636, 0.44829055899754167, 0.8524657934904099, 0.6697340414393693, 0.17481389874592423,
    ]);
    expect(state).toBe(567894515);
  });

  it("returns values in [0, 1) and a uint32 state", () => {
    let state = 0;
    for (let i = 0; i < 1000; i++) {
      const r = nextRandom(state);
      expect(r.value).toBeGreaterThanOrEqual(0);
      expect(r.value).toBeLessThan(1);
      expect(Number.isInteger(r.state) && r.state >= 0 && r.state < 2 ** 32).toBe(true);
      state = r.state;
    }
  });
});
