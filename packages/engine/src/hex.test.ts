import { describe, expect, it } from "vitest";
import {
  hex,
  hexDistance,
  hexesInRange,
  hexKey,
  hexNeighbors,
  hexRing,
  hexRound,
  hexToOffset,
  offsetToHex,
  parseHexKey,
} from "./hex";

describe("hexNeighbors", () => {
  it("returns six distinct hexes at distance 1", () => {
    const center = hex(2, -1);
    const neighbors = hexNeighbors(center);
    expect(neighbors).toHaveLength(6);
    expect(new Set(neighbors.map(hexKey)).size).toBe(6);
    for (const n of neighbors) expect(hexDistance(center, n)).toBe(1);
  });
});

describe("hexDistance", () => {
  it("is zero for the same hex", () => {
    expect(hexDistance(hex(3, 4), hex(3, 4))).toBe(0);
  });

  it("is symmetric and counts steps across axes", () => {
    expect(hexDistance(hex(0, 0), hex(3, -3))).toBe(3);
    expect(hexDistance(hex(0, 0), hex(2, 1))).toBe(3);
    expect(hexDistance(hex(2, 1), hex(0, 0))).toBe(3);
  });
});

describe("hexRound", () => {
  it("keeps integer coordinates", () => {
    expect(hexRound(2, -3)).toEqual(hex(2, -3));
  });

  it("rounds points inside a hex to that hex", () => {
    expect(hexRound(0.3, 0.2)).toEqual(hex(0, 0));
    expect(hexRound(0.9, -0.1)).toEqual(hex(1, 0));
    expect(hexRound(-0.2, 0.1)).toEqual(hex(0, 0));
  });

  it("never returns negative zero", () => {
    const h = hexRound(-0.1, -0.1);
    expect(Object.is(h.q, -0)).toBe(false);
    expect(Object.is(h.r, -0)).toBe(false);
  });
});

describe("hexKey / parseHexKey", () => {
  it("round-trips including negative coordinates", () => {
    const h = hex(-4, 7);
    expect(parseHexKey(hexKey(h))).toEqual(h);
  });

  it("rejects malformed keys", () => {
    expect(() => parseHexKey("1;2")).toThrow();
    expect(() => parseHexKey("1,2,3")).toThrow();
    expect(() => parseHexKey("a,b")).toThrow();
  });
});

describe("hexRing / hexesInRange", () => {
  it("ring has 6 * radius hexes, all at that distance", () => {
    const center = hex(1, 1);
    const ring = hexRing(center, 3);
    expect(ring).toHaveLength(18);
    for (const h of ring) expect(hexDistance(center, h)).toBe(3);
  });

  it("ring of radius 0 is the center", () => {
    expect(hexRing(hex(5, 5), 0)).toEqual([hex(5, 5)]);
  });

  it("range contains 1 + 3r(r+1) hexes, all within radius", () => {
    const center = hex(0, 0);
    const area = hexesInRange(center, 2);
    expect(area).toHaveLength(19);
    for (const h of area) expect(hexDistance(center, h)).toBeLessThanOrEqual(2);
  });
});

describe("offset conversion (odd-r)", () => {
  it("round-trips for even and odd rows", () => {
    for (let row = 0; row < 6; row++) {
      for (let col = 0; col < 6; col++) {
        expect(hexToOffset(offsetToHex({ col, row }))).toEqual({ col, row });
      }
    }
  });

  it("shifts odd rows right: (0,1) is adjacent to (0,0) and (1,0)", () => {
    const below = offsetToHex({ col: 0, row: 1 });
    expect(hexDistance(below, offsetToHex({ col: 0, row: 0 }))).toBe(1);
    expect(hexDistance(below, offsetToHex({ col: 1, row: 0 }))).toBe(1);
  });
});
