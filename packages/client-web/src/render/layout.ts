import { hexRound, type Hex } from "@empire/engine";

/** Distance from hex center to a corner, in world pixels. */
export const HEX_SIZE = 32;

const SQRT3 = Math.sqrt(3);

export type Point = { x: number; y: number };

/** Center of a pointy-top hex in world pixels. */
export function hexToPixel(h: Hex, size = HEX_SIZE): Point {
  return { x: size * SQRT3 * (h.q + h.r / 2), y: size * 1.5 * h.r };
}

export function pixelToHex(p: Point, size = HEX_SIZE): Hex {
  const q = ((SQRT3 / 3) * p.x - p.y / 3) / size;
  const r = ((2 / 3) * p.y) / size;
  return hexRound(q, r);
}

/** The six corners of a pointy-top hex, clockwise starting upper right. */
export function hexCorners(center: Point, size = HEX_SIZE): Point[] {
  const corners: Point[] = [];
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 180) * (60 * i - 30);
    corners.push({ x: center.x + size * Math.cos(angle), y: center.y + size * Math.sin(angle) });
  }
  return corners;
}

/** End points of the edge shared by two adjacent hexes. */
export function sharedEdge(a: Hex, b: Hex, size = HEX_SIZE): [Point, Point] {
  const target = hexToPixel(b, size);
  const byDistance = hexCorners(hexToPixel(a, size), size).sort(
    (p1, p2) => Math.hypot(p1.x - target.x, p1.y - target.y) - Math.hypot(p2.x - target.x, p2.y - target.y),
  );
  return [byDistance[0]!, byDistance[1]!];
}
