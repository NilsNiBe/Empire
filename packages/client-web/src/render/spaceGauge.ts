import { getUnitType, usedSpace, type GameRules, type GameState, type Hex } from "@empire/engine";
import { HEX_SIZE, hexCorners, type Point } from "./layout";

/**
 * Space gauge of an occupied hex: a ring just inside the hex outline with one
 * segment per space point, filled clockwise from the top.
 */

/** Distance of the ring from the hex outline at HEX_SIZE; leaves room for the city frame. */
const INSET = 5.5;
/** Part of each segment left empty, so the points can be counted. */
const GAP = 0.16;

export type SpaceUse = {
  readonly used: number;
  readonly capacity: number;
  readonly free: number;
  /** Not even the smallest unit fits any more. */
  readonly full: boolean;
};

export function spaceUse(state: GameState, rules: GameRules, h: Hex): SpaceUse {
  const capacity = rules.units.hexCapacity;
  const used = usedSpace(state, rules, h);
  const free = Math.max(0, capacity - used);
  return { used, capacity, free, full: free < Math.min(...rules.units.unitTypes.map((t) => t.spaceCost)) };
}

/** Space points several units need together. */
export function spaceNeeded(rules: GameRules, units: readonly { readonly typeId: string }[]): number {
  return units.reduce((sum, u) => sum + getUnitType(rules.units, u.typeId).spaceCost, 0);
}

/** One line per space point around a hex centered on (0, 0), clockwise from the top corner. */
export function gaugeSegments(capacity: number, size = HEX_SIZE): Point[][] {
  const corners = hexCorners({ x: 0, y: 0 }, size - (INSET * size) / HEX_SIZE);
  const ring = [corners[5]!, ...corners];
  /** Point at `t` sides along the ring, 0 to 6. */
  const at = (t: number): Point => {
    const side = Math.min(5, Math.floor(t));
    const [a, b] = [ring[side]!, ring[side + 1]!];
    return { x: a.x + (b.x - a.x) * (t - side), y: a.y + (b.y - a.y) * (t - side) };
  };
  const length = 6 / capacity;
  return Array.from({ length: capacity }, (_, i) => {
    const from = (i + GAP / 2) * length;
    const to = (i + 1 - GAP / 2) * length;
    // Follow the corners a segment passes when the capacity is not a multiple of six.
    const passed = [1, 2, 3, 4, 5].filter((c) => c > from && c < to).map(at);
    return [at(from), ...passed, at(to)];
  });
}
