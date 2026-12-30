import { EXPERIENCE_LEVELS, type Experience } from "@empire/engine";
import type { Point } from "./layout";

/**
 * Unit type symbols as renderer-neutral geometry, so the Pixi map and the SVG
 * views (and any future renderer) draw identical pictures. Every symbol is a
 * bold silhouette: on the map it is often only about ten pixels high.
 */
export type SymbolShape = (
  | { readonly kind: "area"; readonly points: readonly Point[] }
  | { readonly kind: "line"; readonly points: readonly Point[]; readonly width: number }
  | { readonly kind: "dot"; readonly cx: number; readonly cy: number; readonly r: number }
) & {
  /** Drawn in the unit's background color instead of white, to cut details out of the silhouette. */
  readonly cut?: true;
};

/** HP bar fill color: green, yellow, red. */
export function hpColor(ratio: number): string {
  if (ratio > 0.66) return "#4caf50";
  if (ratio > 0.33) return "#f1c40f";
  return "#e74c3c";
}

/** Color of the experience pips. */
export const PIP_COLOR = "#ffd54a";

/** Centers of the experience pips along the upper left edge: none for recruits, up to three for elite units. */
export function experiencePips(experience: Experience, x: number, y: number, h: number): { readonly r: number; readonly centers: readonly Point[] } {
  const r = Math.max(1.3, h * 0.09);
  const count = EXPERIENCE_LEVELS.indexOf(experience);
  return { r, centers: Array.from({ length: count }, (_, i) => ({ x: x + r * 1.6 + i * r * 2.6, y: y + r * 1.6 })) };
}

/** Symbols are designed on this grid and scaled to the unit's box, which has the same proportions. */
const GRID = { width: 30, height: 20 };

type Pair = readonly [number, number];
const area = (...points: Pair[]): SymbolShape => ({ kind: "area", points: points.map(([x, y]) => ({ x, y })) });
const line = (width: number, ...points: Pair[]): SymbolShape => ({ kind: "line", width, points: points.map(([x, y]) => ({ x, y })) });
const dot = (cx: number, cy: number, r: number): SymbolShape => ({ kind: "dot", cx, cy, r });
const cut = (shape: SymbolShape): SymbolShape => ({ ...shape, cut: true });

/** Standing soldier without headgear and weapon, centered on `x`. */
const soldier = (x: number): SymbolShape[] => [
  dot(x, 5, 2.4),
  area([x - 3.8, 7.8], [x + 3.8, 7.8], [x + 3, 13.2], [x - 3, 13.2]),
  area([x - 3, 13], [x - 0.3, 13], [x - 0.9, 19], [x - 3.9, 19]),
  area([x + 0.3, 13], [x + 3, 13], [x + 3.9, 19], [x + 0.9, 19]),
];

/** Horse's head looking right, like the knight of a chess set; `x` is its left edge. */
const horseHead = (x: number): SymbolShape[] => [
  area(
    [x + 2, 19], [x + 1.6, 12.5], [x + 3.2, 7], [x + 6.2, 3.6], [x + 6.4, 0.8], [x + 8.8, 2.8],
    [x + 11.6, 4.4], [x + 15.6, 9], [x + 15.2, 11.4], [x + 12.8, 12], [x + 9.4, 10.2], [x + 9.6, 13], [x + 12.4, 19],
  ),
  cut(dot(x + 9.3, 5.9, 0.9)),
];

/** Round shield with a boss. */
const roundShield = (x: number, y: number, r: number): SymbolShape[] => [dot(x, y, r), cut(dot(x, y, r - 1.3)), dot(x, y, r - 2.2)];

/** Spoked wheel. */
const wheel = (x: number, y: number, r: number): SymbolShape[] => [
  dot(x, y, r),
  cut(dot(x, y, r - 1.4)),
  line(1, [x, y - r + 0.6], [x, y + r - 0.6]),
  line(1, [x - r + 0.6, y], [x + r - 0.6, y]),
];

const SYMBOLS: Readonly<Record<string, readonly SymbolShape[]>> = {
  warriors: [
    ...soldier(13),
    // Shaggy hair and a raised club.
    area([9.8, 5.6], [9.6, 2.4], [11.4, 1], [13, 1.8], [14.8, 1], [16.4, 2.6], [16.2, 5.6]),
    line(1.8, [16, 9], [19.6, 9.6]),
    area([18.6, 11], [20.4, 11.4], [25, 3.4], [24, 0.8], [21, 0.8]),
  ],
  archers: [
    ...soldier(10),
    // Drawn bow with an arrow.
    line(1.8, [13, 9], [19, 9]),
    line(1.8, [17.6, 0.8], [21.6, 3.6], [23, 9.6], [21.6, 15.6], [17.6, 18.6]),
    line(0.8, [17.6, 0.8], [14.6, 9.6], [17.6, 18.6]),
    line(1.2, [14.6, 9.6], [26, 9.6]),
    area([25, 7.6], [29, 9.6], [25, 11.6]),
  ],
  spearmen: [
    ...soldier(12),
    ...roundShield(8.4, 11, 4.6),
    // Upright spear.
    line(1.8, [15, 9.4], [20.4, 10]),
    line(1.4, [20.8, 19], [20.8, 4]),
    area([18.6, 5.4], [20.8, 0.4], [23, 5.4]),
  ],
  swordsmen: [
    ...soldier(14),
    // Helmet with a crest, rectangular shield, raised sword.
    area([10.8, 5], [11, 2.4], [14, 1.4], [17, 2.4], [17.2, 5]),
    line(1.6, [11.6, 1], [14, 0.8], [16.4, 1]),
    area([4.6, 6.6], [10.8, 6.6], [10.8, 16.4], [4.6, 16.4]),
    cut(line(1, [7.7, 7.6], [7.7, 15.4])),
    line(1.8, [17, 9], [21, 8]),
    line(1.9, [21, 8.6], [25.6, 0.9]),
    line(1.4, [19.4, 5.8], [23.4, 8.2]),
  ],
  horsemen: [
    ...horseHead(1.6),
    // Short javelin held high.
    line(1.4, [18.4, 14], [27.4, 4]),
    area([25, 3.4], [29.2, 1.4], [28, 6]),
  ],
  catapult: [
    // Throwing arm with a stone on a wheeled frame.
    area([3, 13], [27, 13], [27, 15.2], [3, 15.2]),
    line(2, [19, 13], [12, 4.4]),
    line(1.6, [14, 13], [16.6, 7.4], [20.4, 13]),
    line(2, [24.6, 13], [9, 5]),
    dot(7, 3.8, 2.9),
    ...wheel(8, 16, 3.4),
    ...wheel(22, 16, 3.4),
  ],
  galley: [
    // Curved hull with a striped square sail and oars.
    area([1.4, 10.6], [4.6, 12.6], [24, 12.6], [28.6, 9], [26, 16], [5, 16]),
    line(1.3, [14.6, 13], [14.6, 0.8]),
    area([7.6, 2], [21.6, 2], [20.4, 10], [8.8, 10]),
    cut(line(1, [12, 2], [12.2, 10])),
    cut(line(1, [17.2, 2], [17, 10])),
    ...[8, 13, 18, 23].map((x) => line(1.1, [x, 15], [x - 2.4, 19])),
  ],
  pikemen: [
    ...soldier(11),
    // Kettle hat and a very long pike with a blade.
    area([6.8, 4.8], [8.6, 3.4], [9, 1.4], [13, 1.4], [13.4, 3.4], [15.2, 4.8]),
    line(1.8, [14, 9.4], [19.4, 8.6]),
    line(1.4, [16.4, 19], [23.6, 3]),
    area([22, 4], [25.4, 0.4], [25.4, 5.4]),
    area([21, 6], [26.4, 8.4], [22, 9.4]),
  ],
  crossbowmen: [
    ...soldier(9),
    area([5.8, 5], [6.2, 2.2], [9, 1.2], [11.8, 2.2], [12.2, 5]),
    // Crossbow held level.
    line(1.8, [12, 9.4], [17, 9.8]),
    line(2.4, [14, 9.4], [25, 9.4]),
    line(1.9, [21.6, 2.4], [24.6, 5.4], [25, 9.4], [24.6, 13.4], [21.6, 16.4]),
    line(0.8, [21.6, 2.4], [18, 9.4], [21.6, 16.4]),
    line(1.1, [25, 9.4], [29, 9.4]),
  ],
  knights: [
    ...horseHead(1.4),
    // Armor plate on the head, shield with a cross.
    cut(line(1, [5.4, 9.4], [9, 4.4])),
    area([18.4, 4], [28.4, 4], [28.4, 11], [26.4, 15.4], [23.4, 18], [20.4, 15.4], [18.4, 11]),
    cut(line(1.6, [23.4, 5.2], [23.4, 16])),
    cut(line(1.6, [19.6, 9], [27.2, 9])),
  ],
  musketeers: [
    ...soldier(12),
    // Broad hat with a feather, musket leaning on a rest.
    area([6.2, 4.4], [9, 3.6], [9.8, 1.2], [14.2, 1.2], [15, 3.6], [17.8, 4.4], [17.8, 5.4], [6.2, 5.4]),
    line(1.2, [9.8, 2], [6, 0.8]),
    line(1.8, [15, 9], [19, 9.4]),
    line(2, [13.6, 12], [28.4, 5.4]),
    line(1.2, [23, 8], [23, 19]),
  ],
  cannon: [
    // Short bronze barrel on a carriage, with a pile of balls.
    area([7, 7.6], [22.6, 3.4], [24.2, 8.2], [9.4, 13]),
    dot(8.4, 10.2, 2.9),
    line(2.4, [12, 12], [2, 17.6]),
    ...wheel(13.6, 13.8, 5),
    dot(22, 17, 1.9),
    dot(26, 17, 1.9),
    dot(24, 13.8, 1.9),
  ],
  frigate: [
    // Two masts under full sail, a row of gun ports.
    area([1.6, 12], [28.6, 11], [25.6, 17.4], [4.6, 17.4]),
    ...[8.4, 12.8, 17.2, 21.6].map((x) => cut(area([x - 1, 13.6], [x + 1, 13.6], [x + 1, 15.4], [x - 1, 15.4]))),
    line(1.2, [10, 12], [10, 0.8]),
    line(1.2, [19.6, 12], [19.6, 0.8]),
    area([6.4, 5.4], [14, 5.4], [15, 10.4], [5.4, 10.4]),
    area([7.2, 1], [13, 1], [13.8, 4.6], [6.4, 4.6]),
    area([16.4, 5.4], [23.4, 5.4], [24.4, 10.2], [15.8, 10.2]),
    area([17, 1], [22.4, 1], [23.2, 4.6], [16.4, 4.6]),
  ],
  infantry: [
    ...soldier(13),
    // Steel helmet, arm and rifle.
    area([9.6, 5], [10.2, 2.6], [13, 1.2], [15.8, 2.6], [16.4, 5]),
    line(1.8, [16, 9], [19.4, 11.4]),
    area([19.4, 1.6], [20.6, 1.6], [21, 9.6], [22, 17], [18.6, 17], [19, 9.6]),
  ],
  grenadiers: [
    ...soldier(16),
    // Tall fur cap, and an arm throwing a grenade.
    area([13.2, 4.8], [13, 0.6], [19, 0.6], [18.8, 4.8]),
    line(2, [13, 9], [8.6, 5.6]),
    dot(7, 4, 2.3),
    line(1.7, [22.4, 5], [22.4, 17]),
  ],
  pioneers: [
    // Shovel and pickaxe, crossed.
    line(2, [9.4, 3], [18.8, 14]),
    area([17, 14.4], [20.2, 11.6], [24, 15], [24, 19], [20.4, 18.6]),
    line(2, [20.4, 3.6], [9, 18]),
    line(2.6, [14.6, 2.2], [20.4, 3], [24, 9]),
  ],
  settlers: [
    // Covered wagon.
    area([4, 11], [5, 5], [8, 2.4], [15, 1.6], [22, 2.4], [25, 5], [26, 11]),
    cut(line(0.9, [11, 2.4], [10.4, 10.4])),
    cut(line(0.9, [19, 2.4], [19.6, 10.4])),
    area([3.4, 12], [26.6, 12], [25, 15], [5, 15]),
    dot(9, 15.6, 3.6),
    dot(21, 15.6, 3.6),
    cut(dot(9, 15.6, 1.5)),
    cut(dot(21, 15.6, 1.5)),
  ],
  cavalry: horseHead(6.4),
  hussars: [
    ...horseHead(2),
    // Raised saber.
    line(1.7, [21.4, 17.4], [25, 11.6], [26.2, 6.4], [25.6, 1.8]),
    line(1.7, [19.8, 13], [25.4, 16.2]),
  ],
  rangers: [
    ...soldier(12),
    // Wide-brimmed hat, field glasses and rifle on the back.
    area([6.4, 4.6], [9, 3.8], [9.8, 1], [14.2, 1], [15, 3.8], [17.6, 4.6], [17.6, 5.6], [6.4, 5.6]),
    line(1.8, [15, 9.4], [19, 7]),
    area([18, 4.4], [24, 3], [24.6, 6.6], [18.8, 8]),
    line(1.5, [6.4, 17], [9.4, 7]),
  ],
  guards: [
    ...soldier(18),
    area([14.6, 5], [15.2, 2.6], [18, 1.2], [20.8, 2.6], [21.4, 5]),
    // Large shield in front.
    area([4, 4.6], [9.4, 3], [14.8, 4.6], [14.8, 11.6], [12.6, 16], [9.4, 18.6], [6.2, 16], [4, 11.6]),
    cut(line(1.2, [9.4, 4.8], [9.4, 16.6])),
    cut(line(1.2, [5, 9.4], [13.8, 9.4])),
  ],
  lancers: [
    ...horseHead(2),
    // Lance with pennant.
    line(1.6, [22.4, 19], [22.4, 1]),
    area([22.4, 1.4], [28.8, 3.6], [22.4, 6.4]),
  ],
  yeomen: [
    ...soldier(17),
    // Flat straw hat and a pitchfork.
    area([11, 4.8], [14.4, 4], [15, 1.6], [19, 1.6], [19.6, 4], [23, 4.8]),
    line(1.8, [14, 9.4], [9, 11]),
    line(1.6, [8, 19], [8, 6]),
    line(1.5, [4.8, 1], [4.8, 5], [6, 6.6], [10, 6.6], [11.2, 5], [11.2, 1]),
    line(1.5, [8, 6.6], [8, 1]),
  ],
  destroyer: [
    // Slim hull, one gun, bridge with mast.
    area([1, 12.6], [29, 11], [25.6, 17], [4, 17]),
    area([10, 12], [10, 8], [13, 8], [13, 5], [16.6, 5], [16.6, 8], [19, 8], [19, 12]),
    line(1.2, [14.8, 5], [14.8, 1]),
    line(1.6, [21, 10.4], [27, 8.4]),
    line(1.1, [2, 18.8], [28, 18.8]),
  ],
  battleship: [
    // Heavy hull, tall superstructure, big guns fore and aft.
    area([0.6, 11.4], [29.4, 10.4], [26.4, 17.4], [3, 17.4]),
    area([10.4, 11], [10.4, 6], [12.6, 6], [12.6, 2.4], [17.4, 2.4], [17.4, 6], [19, 6], [19, 11]),
    area([20, 11], [20, 7.6], [23.6, 7.6], [23.6, 11]),
    line(2.2, [23, 8.6], [29.4, 5.8]),
    area([5.8, 11.4], [5.8, 8], [9.4, 8], [9.4, 11.4]),
    line(2.2, [6.4, 9], [0.6, 6.2]),
    line(1.2, [1.6, 19], [28.4, 19]),
  ],
  fighter: [
    // Seen from above, nose to the right: straight wings, small tail.
    area([28, 10], [24, 11.6], [5, 11.4], [3, 10], [5, 8.6], [24, 8.4]),
    area([19.6, 9], [16, 0.8], [12.4, 0.8], [13.4, 9]),
    area([19.6, 11], [16, 19.2], [12.4, 19.2], [13.4, 11]),
    area([7, 9], [5, 5], [2.8, 5], [3.4, 9]),
    area([7, 11], [5, 15], [2.8, 15], [3.4, 11]),
  ],
  bomber: [
    // Swept wings with four engines.
    area([29, 10], [25.6, 12.2], [3, 12], [1, 10], [3, 8], [25.6, 7.8]),
    area([21, 8.4], [12.4, 0.4], [8.6, 0.4], [13, 8.4]),
    area([21, 11.6], [12.4, 19.6], [8.6, 19.6], [13, 11.6]),
    area([6, 8.4], [2.6, 3.6], [0.6, 3.6], [1.8, 8.4]),
    area([6, 11.6], [2.6, 16.4], [0.6, 16.4], [1.8, 11.6]),
    line(1.8, [14, 5], [18.8, 5]),
    line(1.8, [14, 15], [18.8, 15]),
    line(1.8, [10.4, 2.2], [14.6, 2.2]),
    line(1.8, [10.4, 17.8], [14.6, 17.8]),
  ],
  artillery: [
    // Field gun with raised barrel.
    line(3.4, [11, 11.4], [26.6, 2.8]),
    line(2.2, [12, 13], [2, 18.4]),
    dot(13, 13.4, 5.4),
    cut(dot(13, 13.4, 3.5)),
    line(1.1, [13, 8.6], [13, 18.2]),
    line(1.1, [8.2, 13.4], [17.8, 13.4]),
  ],
  anti_tank: [
    // Low gun with shield, long level barrel and muzzle brake.
    line(2, [12, 9], [27.4, 9]),
    area([25.6, 7], [28.8, 7], [28.8, 11], [25.6, 11]),
    area([9.4, 3.4], [13, 2.4], [14.4, 15], [10.2, 15]),
    line(2, [10.4, 13], [1.6, 18]),
    dot(12, 15.4, 3.6),
    cut(dot(12, 15.4, 1.4)),
  ],
  tank: [
    // Turret with gun, hull, tracks with road wheels.
    line(1.9, [16, 6.2], [28.6, 5.2]),
    area([8, 9], [9.4, 4], [17, 3.6], [19.4, 9]),
    area([3, 9], [23.4, 9], [26.4, 12], [2, 12]),
    area([1.6, 14.4], [3.4, 12.2], [25.6, 12.2], [27.8, 14.4], [24.8, 18.6], [5, 18.6]),
    ...[6.6, 12.2, 17.6, 23].map((x) => cut(dot(x, 15.4, 1.75))),
  ],
  heavy_tank: [
    // Thick gun with muzzle brake, massive two-tier turret, deep side skirt.
    line(2.8, [16, 5.6], [28, 5]),
    area([25.4, 2.6], [29, 2.4], [29, 7.6], [25.4, 7.6]),
    area([10, 3], [10.4, 0.8], [15, 0.8], [15.4, 3]),
    area([5, 8.8], [6.4, 2.8], [18, 2.6], [20.6, 8.8]),
    area([1.6, 8.6], [25, 8.6], [28.4, 12.4], [0.8, 12.4]),
    area([0.8, 12.2], [28.4, 12.2], [28.8, 14.6], [25.6, 19], [4, 19], [0.8, 14.6]),
    cut(line(0.9, [1.6, 12.6], [27.8, 12.6])),
    ...[5.4, 10.2, 15, 19.8, 24.4].map((x) => cut(dot(x, 16, 1.5))),
  ],
  mechanized_infantry: [
    // Half-track: two soldiers in the open back, driver's cab, front wheel and rear track.
    dot(6.6, 4, 2.1),
    dot(12, 4, 2.1),
    area([1.8, 6.4], [16, 6.4], [17, 3.4], [20.4, 3.4], [22, 8], [28.4, 9.2], [28.4, 14], [1.8, 14]),
    cut(area([18, 5], [19.6, 5], [20.6, 7.8], [17.6, 7.8])),
    area([2, 13], [16, 13], [17.4, 15.4], [15.2, 18.8], [4, 18.8], [1.8, 15.4]),
    ...[5.6, 9.6, 13.6].map((x) => cut(dot(x, 16, 1.3))),
    dot(24, 15.4, 3.5),
    cut(dot(24, 15.4, 1.3)),
  ],
};

/** Buildings share the grid and style of the units; they only appear in lists and below their city. */
const BUILDING_SYMBOLS: Readonly<Record<string, readonly SymbolShape[]>> = {
  temple: [
    // Stepped mound with a shrine on top.
    area([2, 19], [2, 15.4], [6, 15.4], [6, 11.6], [10, 11.6], [10, 8], [20, 8], [20, 11.6], [24, 11.6], [24, 15.4], [28, 15.4], [28, 19]),
    cut(area([13.4, 19], [13.8, 9.6], [16.2, 9.6], [16.6, 19])),
    area([11, 8], [11, 4.6], [15, 1], [19, 4.6], [19, 8]),
  ],
  aqueduct: [
    // Water channel on arches.
    area([1, 3], [29, 3], [29, 19], [1, 19]),
    cut(line(1.1, [1, 6], [29, 6])),
    ...[5.6, 15, 24.4].map((x) => cut(area([x - 3, 19], [x - 3, 11.4], [x - 1.8, 9.2], [x + 1.8, 9.2], [x + 3, 11.4], [x + 3, 19]))),
  ],
  workshop: [
    // Hammer on an anvil.
    area([3, 10.4], [9, 9.4], [25, 9.4], [25, 12], [19.6, 13.4], [19.6, 15.4], [23, 17], [23, 19], [9, 19], [9, 17], [12.4, 15.4], [12.4, 13.4], [7, 13]),
    line(1.8, [14, 6.6], [25.4, 3]),
    area([10, 3.4], [15.4, 1.6], [17, 6.4], [11.6, 8.2]),
  ],
  university: [
    // Mortarboard.
    area([1.6, 7.6], [15, 2], [28.4, 7.6], [15, 13.2]),
    area([7.4, 11.4], [15, 14.8], [22.6, 11.4], [22.6, 15.6], [19, 17.8], [15, 18.4], [11, 17.8], [7.4, 15.6]),
    line(1.2, [26, 8.6], [26, 15]),
    dot(26, 16, 1.6),
  ],
  bank: [
    // Strongbox with a coin.
    area([3, 8], [5, 3], [25, 3], [27, 8]),
    area([3, 9], [27, 9], [27, 19], [3, 19]),
    cut(dot(15, 13.4, 3.6)),
    dot(15, 13.4, 2.3),
  ],
  hospital: [
    // House with a cross.
    area([3, 19], [3, 6], [15, 1], [27, 6], [27, 19]),
    cut(area([13.2, 6], [16.8, 6], [16.8, 9.4], [20.4, 9.4], [20.4, 13], [16.8, 13], [16.8, 16.4], [13.2, 16.4], [13.2, 13], [9.6, 13], [9.6, 9.4], [13.2, 9.4])),
  ],
  power_plant: [
    // Cooling tower and a flash of lightning.
    area([2, 19], [4.4, 11], [4, 5], [14, 5], [13.6, 11], [16, 19]),
    dot(7, 2.8, 1.8),
    dot(10.6, 2.2, 1.6),
    area([22.6, 1.6], [17.4, 11], [21.4, 11], [19, 19], [27.4, 8.6], [23, 8.6], [26, 1.6]),
  ],
  laboratory: [
    // Flask, half full.
    area([12, 1], [18, 1], [18, 2.8], [17, 2.8], [17, 8], [24.6, 17], [23.4, 19], [6.6, 19], [5.4, 17], [13, 8], [13, 2.8], [12, 2.8]),
    cut(area([14.2, 4], [15.8, 4], [15.8, 8.6], [18.6, 12], [11.4, 12], [14.2, 8.6])),
    cut(dot(12.4, 15.2, 1.2)),
    cut(dot(17, 16, 0.9)),
  ],
  granary: [
    // Silo with a dome next to a barn.
    area([4, 19], [4, 6], [5.4, 3], [8, 1.8], [10.6, 3], [12, 6], [12, 19]),
    cut(line(1, [4, 8], [12, 8])),
    cut(line(1, [4, 13], [12, 13])),
    area([13.4, 19], [13.4, 10.4], [20, 5], [26.6, 10.4], [26.6, 19]),
    cut(area([17.6, 19], [17.6, 12.6], [22.4, 12.6], [22.4, 19])),
  ],
  library: [
    // Open book.
    area([15, 5], [10, 2.6], [2.6, 3], [2.6, 16.4], [10, 16], [15, 18.6]),
    area([15, 5], [20, 2.6], [27.4, 3], [27.4, 16.4], [20, 16], [15, 18.6]),
    cut(line(1.1, [15, 4.6], [15, 19])),
    ...[7, 10.4].flatMap((y) => [cut(line(1, [5.4, y - 0.4], [12.4, y + 0.8])), cut(line(1, [24.6, y - 0.4], [17.6, y + 0.8]))]),
  ],
  barracks: [
    // Long house with a flag.
    area([2.4, 19], [2.4, 11.4], [5.4, 7.4], [24.6, 7.4], [27.6, 11.4], [27.6, 19]),
    ...[6, 10.6, 19.4, 24].map((x) => cut(area([x - 1.2, 12.6], [x + 1.2, 12.6], [x + 1.2, 15.6], [x - 1.2, 15.6]))),
    cut(area([13.4, 19], [13.4, 12.6], [16.6, 12.6], [16.6, 19])),
    line(1.1, [15, 8], [15, 0.8]),
    area([15, 0.8], [21.6, 2.6], [15, 4.6]),
  ],
  walls: [
    // Battlements with a gate.
    area(
      [2.6, 19], [2.6, 3], [6, 3], [6, 6.2], [9, 6.2], [9, 3], [13, 3], [13, 6.2], [17, 6.2],
      [17, 3], [21, 3], [21, 6.2], [24, 6.2], [24, 3], [27.4, 3], [27.4, 19],
    ),
    cut(area([12, 19], [12, 13], [13.4, 11], [16.6, 11], [18, 13], [18, 19])),
  ],
  harbor: [
    // Anchor.
    dot(15, 3.4, 2.4),
    cut(dot(15, 3.4, 1)),
    line(2, [15, 5.4], [15, 18]),
    line(1.8, [10.6, 7.8], [19.4, 7.8]),
    line(2.2, [6.6, 11.4], [8, 15], [11, 17.6], [15, 18.4], [19, 17.6], [22, 15], [23.4, 11.4]),
    area([4.4, 13.6], [6.4, 9], [9.8, 12.6]),
    area([25.6, 13.6], [23.6, 9], [20.2, 12.6]),
  ],
  airfield: [
    // Runway with markings and control tower.
    area([1.6, 19], [9.4, 8.6], [14, 8.6], [16.4, 19]),
    cut(line(1.2, [11.2, 10], [10.8, 12.4])),
    cut(line(1.2, [10.4, 14.4], [9.8, 18])),
    area([20, 19], [21, 8], [26, 8], [27, 19]),
    area([18.6, 8], [19.6, 3], [27.4, 3], [28.4, 8]),
    cut(line(1.6, [20.6, 5.6], [26.4, 5.6])),
  ],
  market: [
    // Stack of coins.
    ...[16.8, 12.8, 8.8].map((y) => area([3, y - 1.5], [15, y - 1.5], [15, y + 1.5], [3, y + 1.5])),
    dot(21, 11, 7),
    cut(dot(21, 11, 5)),
    dot(21, 11, 3),
  ],
  factory: [
    // Saw-tooth roof and chimney.
    area([2.4, 19], [2.4, 10.6], [9, 6.4], [9, 10.6], [15.6, 6.4], [15.6, 10.6], [20.4, 7.6], [21, 1.6], [25.4, 1.6], [26.4, 19]),
    ...[6, 12, 18].map((x) => cut(area([x - 1.6, 13], [x + 1.6, 13], [x + 1.6, 16], [x - 1.6, 16]))),
  ],
  theater: [
    // Columns under a pediment.
    area([2.4, 7], [15, 0.8], [27.6, 7]),
    ...[5.4, 11.8, 18.2, 24.6].map((x) => area([x - 1.4, 8], [x + 1.4, 8], [x + 1.4, 16], [x - 1.4, 16])),
    area([2.4, 16.8], [27.6, 16.8], [27.6, 19.2], [2.4, 19.2]),
  ],
};

/** Unit types without a picture of their own, e.g. from mods. */
const UNKNOWN: readonly SymbolShape[] = [area([15, 2], [23, 10], [15, 18], [7, 10]), cut(area([15, 6], [19, 10], [15, 14], [11, 10]))];

/** Shapes for the symbol of a unit type or building inside the unit rectangle (x, y, w, h), in drawing order. */
export function unitSymbolShapes(typeId: string, x: number, y: number, w: number, h: number): SymbolShape[] {
  const scale = Math.min(w / GRID.width, h / GRID.height);
  const left = x + (w - GRID.width * scale) / 2;
  const top = y + (h - GRID.height * scale) / 2;
  const at = (p: Point): Point => ({ x: left + p.x * scale, y: top + p.y * scale });
  return (SYMBOLS[typeId] ?? BUILDING_SYMBOLS[typeId] ?? UNKNOWN).map((s) => {
    if (s.kind === "dot") return { ...s, cx: left + s.cx * scale, cy: top + s.cy * scale, r: s.r * scale };
    if (s.kind === "line") return { ...s, points: s.points.map(at), width: s.width * scale };
    return { ...s, points: s.points.map(at) };
  });
}
