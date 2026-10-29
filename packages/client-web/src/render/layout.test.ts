import { describe, expect, it } from "vitest";
import { hex, hexNeighbors, hexesInRange } from "@empire/engine";
import { HEX_SIZE, hexCorners, hexToPixel, pixelToHex, sharedEdge } from "./layout";

describe("hexToPixel / pixelToHex", () => {
  it("round-trips hex centers", () => {
    for (const h of hexesInRange(hex(3, 2), 3)) {
      expect(pixelToHex(hexToPixel(h))).toEqual(h);
    }
  });

  it("maps points near the edge but inside a hex to that hex", () => {
    const center = hexToPixel(hex(2, 1));
    const inside = { x: center.x + HEX_SIZE * 0.8, y: center.y };
    expect(pixelToHex(inside)).toEqual(hex(2, 1));
  });
});

describe("hexCorners", () => {
  it("returns six corners at hex size distance from the center", () => {
    const center = { x: 10, y: 20 };
    const corners = hexCorners(center);
    expect(corners).toHaveLength(6);
    for (const c of corners) expect(Math.hypot(c.x - center.x, c.y - center.y)).toBeCloseTo(HEX_SIZE);
  });
});

describe("sharedEdge", () => {
  it("returns two points equidistant from both hex centers", () => {
    const a = hex(1, 1);
    for (const b of hexNeighbors(a)) {
      const ca = hexToPixel(a);
      const cb = hexToPixel(b);
      for (const p of sharedEdge(a, b)) {
        expect(Math.hypot(p.x - ca.x, p.y - ca.y)).toBeCloseTo(Math.hypot(p.x - cb.x, p.y - cb.y));
      }
    }
  });
});
