/**
 * Hex grid math for pointy-top hexes in axial coordinates (q, r).
 *
 * Maps are authored in "odd-r" offset coordinates (col, row): odd rows are
 * shifted right by half a hex. See https://www.redblobgames.com/grids/hexagons/
 */

export type Hex = { readonly q: number; readonly r: number };

/** Map key for a hex, e.g. "3,-1". Used in JSON-serializable lookup tables. */
export type HexKey = string;

/** Neighbor directions, clockwise starting east. */
export const HEX_DIRECTIONS: readonly Hex[] = [
  { q: 1, r: 0 }, // E
  { q: 1, r: -1 }, // NE
  { q: 0, r: -1 }, // NW
  { q: -1, r: 0 }, // W
  { q: -1, r: 1 }, // SW
  { q: 0, r: 1 }, // SE
];

export function hex(q: number, r: number): Hex {
  return { q, r };
}

export function hexEquals(a: Hex, b: Hex): boolean {
  return a.q === b.q && a.r === b.r;
}

export function hexAdd(a: Hex, b: Hex): Hex {
  return { q: a.q + b.q, r: a.r + b.r };
}

export function hexNeighbor(h: Hex, direction: number): Hex {
  return hexAdd(h, HEX_DIRECTIONS[direction]!);
}

export function hexNeighbors(h: Hex): Hex[] {
  return HEX_DIRECTIONS.map((d) => hexAdd(h, d));
}

export function hexDistance(a: Hex, b: Hex): number {
  const dq = a.q - b.q;
  const dr = a.r - b.r;
  return (Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2;
}

/** Rounds fractional axial coordinates to the hex that contains them. */
export function hexRound(q: number, r: number): Hex {
  const s = -q - r;
  let rq = Math.round(q);
  let rr = Math.round(r);
  const rs = Math.round(s);
  const dq = Math.abs(rq - q);
  const dr = Math.abs(rr - r);
  const ds = Math.abs(rs - s);
  if (dq > dr && dq > ds) {
    rq = -rr - rs;
  } else if (dr > ds) {
    rr = -rq - rs;
  }
  // "+ 0" turns -0 into 0 so keys and equality checks stay stable.
  return { q: rq + 0, r: rr + 0 };
}

/**
 * Hexes on the straight line from `a` to `b`, both included. A tiny fixed nudge
 * resolves lines running exactly along hex edges the same way every time, so
 * line-of-sight rules stay deterministic and portable.
 */
export function hexLine(a: Hex, b: Hex): Hex[] {
  const n = hexDistance(a, b);
  const line: Hex[] = [];
  for (let i = 0; i <= n; i++) {
    const t = n === 0 ? 0 : i / n;
    line.push(hexRound(a.q + (b.q - a.q) * t + 1e-6, a.r + (b.r - a.r) * t + 1e-6));
  }
  return line;
}

export function hexKey(h: Hex): HexKey {
  return `${h.q},${h.r}`;
}

export function parseHexKey(key: HexKey): Hex {
  const parts = key.split(",");
  const q = Number(parts[0]);
  const r = Number(parts[1]);
  if (parts.length !== 2 || !Number.isInteger(q) || !Number.isInteger(r)) {
    throw new Error(`Invalid hex key: "${key}"`);
  }
  return { q, r };
}

/** All hexes at exactly `radius` steps from `center`, clockwise. */
export function hexRing(center: Hex, radius: number): Hex[] {
  if (radius === 0) return [center];
  const result: Hex[] = [];
  const start = HEX_DIRECTIONS[4]!;
  let current = { q: center.q + start.q * radius, r: center.r + start.r * radius };
  for (let side = 0; side < 6; side++) {
    for (let step = 0; step < radius; step++) {
      result.push(current);
      current = hexNeighbor(current, side);
    }
  }
  return result;
}

/** All hexes within `radius` steps of `center`, including the center. */
export function hexesInRange(center: Hex, radius: number): Hex[] {
  const result: Hex[] = [];
  for (let dq = -radius; dq <= radius; dq++) {
    const rMin = Math.max(-radius, -dq - radius);
    const rMax = Math.min(radius, -dq + radius);
    for (let dr = rMin; dr <= rMax; dr++) {
      result.push({ q: center.q + dq, r: center.r + dr });
    }
  }
  return result;
}

export type OffsetCoord = { readonly col: number; readonly row: number };

export function offsetToHex({ col, row }: OffsetCoord): Hex {
  return { q: col - (row - (row & 1)) / 2, r: row };
}

export function hexToOffset(h: Hex): OffsetCoord {
  return { col: h.q + (h.r - (h.r & 1)) / 2, row: h.r };
}
