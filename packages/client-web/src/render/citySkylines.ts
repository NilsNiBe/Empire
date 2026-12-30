import type { Point } from "./layout";

/**
 * How a city looks in every age, as plain geometry for the map (Pixi) and the
 * announcement of a new age (SVG). Each picture stands on the baseline y = 0
 * and is at most 30 wide and 20 high; the city grows with its citizens.
 */
export type SkylineShape =
  | { readonly kind: "area"; readonly points: readonly Point[]; readonly color: string }
  | { readonly kind: "dot"; readonly cx: number; readonly cy: number; readonly r: number; readonly color: string };

type Pair = readonly [number, number];
const area = (color: string, ...points: Pair[]): SkylineShape => ({ kind: "area", color, points: points.map(([x, y]) => ({ x, y })) });
const dot = (color: string, cx: number, cy: number, r: number): SkylineShape => ({ kind: "dot", color, cx, cy, r });
/** Box standing on the ground: left edge, width, height. */
const box = (color: string, x: number, w: number, h: number, base = 0): SkylineShape => area(color, [x, base], [x, base - h], [x + w, base - h], [x + w, base]);
const gable = (color: string, x: number, w: number, base: number, h: number): SkylineShape => area(color, [x - 0.8, base], [x + w / 2, base - h], [x + w + 0.8, base]);

type Part = readonly SkylineShape[];

const hut = (x: number): Part => [area("#8a6a3e", [x, 0], [x + 3.5, -7], [x + 7, 0]), area("#3e2d18", [x + 2.5, 0], [x + 3.5, -3], [x + 4.5, 0])];
const house = (x: number, wall: string, roof: string, h = 5): Part => [box(wall, x, 6, h), gable(roof, x, 6, -h, 3), box("#4a3a2a", x + 2.2, 1.6, 2.6)];
const windows = (x: number, w: number, h: number, color: string): Part => {
  const result: SkylineShape[] = [];
  for (let y = 2.4; y + 1 < h; y += 2.6) for (let i = 1; i + 1 < w; i += 2) result.push(box(color, x + i, 1, 1.3, -y));
  return result;
};

/** For every age the parts of its skyline, in the order in which a growing city adds them. */
const AGES: readonly (readonly Part[])[] = [
  // Stone Age: huts around a fire.
  [hut(-8), hut(1), [area("#f39c12", [-1.6, 0], [0, -3.4], [1.6, 0])], hut(-14.5), hut(7.6)],
  // Antiquity: temple with columns between flat houses.
  [
    [box("#e8dfc8", -6, 12, 1.2), ...[-5, -2, 1, 4].map((x) => box("#f5efe0", x, 1.4, 6, -1.2)), box("#e8dfc8", -6, 12, 1.2, -7.2), gable("#c9704a", -6, 12, -8.4, 3.4)],
    [box("#d9b382", -13, 6, 5), box("#4a3a2a", -11, 1.6, 2.6)],
    [box("#d9b382", 7, 6, 6), box("#4a3a2a", 9, 1.6, 2.6)],
    [box("#c79a63", -9.6, 3, 7.6)],
    [box("#c79a63", 11, 3.4, 4)],
  ],
  // Middle Ages: castle keep with battlements, timbered houses.
  [
    [box("#8f939a", -4, 8, 11), ...[-4, -1, 2].map((x) => box("#8f939a", x, 2, 2, -11)), box("#2f3338", -1, 2, 3.6), gable("#7a3b2e", -1, 2, -13, 3)],
    house(-11.4, "#e6d8b8", "#8c4a32"),
    house(5.6, "#e6d8b8", "#8c4a32"),
    [box("#7d8188", -14.6, 3, 8), gable("#7a3b2e", -14.6, 3, -8, 3.6)],
    [box("#7d8188", 12, 3, 8), gable("#7a3b2e", 12, 3, -8, 3.6)],
  ],
  // Renaissance: dome and gabled town houses.
  [
    [box("#e0cda6", -0.7, 1.4, 3.4, -10.6), dot("#b5533c", 0, -7.2, 4.4), box("#e0cda6", -5.4, 10.8, 7.2), box("#cdb58a", -5.4, 10.8, 1, -6.2), box("#6b4a2e", -1.2, 2.4, 3.6)],
    house(-11.8, "#d8a878", "#8c3d2e", 7),
    house(5.8, "#c9b48a", "#8c3d2e", 7),
    [box("#cdb58a", -14.8, 2.6, 11), gable("#8c3d2e", -14.8, 2.6, -11, 4)],
    house(10, "#d8a878", "#8c3d2e", 5),
  ],
  // Industrial age: factory with smoking chimneys.
  [
    [area("#a4553f", [-6, 0], [-6, -7], [-2, -9.6], [-2, -7], [2, -9.6], [2, -7], [6, -9.6], [6, 0]), ...[-4.6, -0.8, 3].map((x) => box("#ffd98a", x, 2, 2.2, -2))],
    [box("#7b3f30", -9.4, 2.2, 14), dot("#9aa0a6", -8.2, -15.4, 1.8), dot("#b4b9be", -6.2, -17.4, 2.3)],
    [box("#8d5a48", 7, 6.4, 9), ...windows(7, 6.4, 9, "#ffd98a")],
    [box("#7b3f30", 14, 1.8, 12), dot("#9aa0a6", 14.8, -13.4, 1.6)],
    [box("#8d5a48", -14.6, 4.6, 7), ...windows(-14.6, 4.6, 7, "#ffd98a")],
  ],
  // Modern age: office blocks of concrete.
  [
    [box("#6d7f91", -4, 7, 15), ...windows(-4, 7, 15, "#ffe9a8")],
    [box("#8593a3", 4, 6, 11), ...windows(4, 6, 11, "#ffe9a8")],
    [box("#596a7b", -10.4, 5.4, 10), ...windows(-10.4, 5.4, 10, "#ffe9a8")],
    [box("#596a7b", 10.8, 4, 8), ...windows(10.8, 4, 8, "#ffe9a8")],
    [box("#8593a3", -15, 4, 6), ...windows(-15, 4, 6, "#ffe9a8")],
  ],
  // Space Age: glass towers and a rocket.
  [
    [area("#4fb3d9", [-5, 0], [-5, -14], [0, -19], [1, -19], [1, 0]), area("#8fd6ee", [-3.6, 0], [-3.6, -12.6], [-2, -14.2], [-2, 0])],
    [area("#3a86b5", [2, 0], [2, -11], [8, -13.4], [8, 0]), box("#a8e2f4", 3.4, 1.2, 9.4), box("#a8e2f4", 5.8, 1.2, 10.4)],
    [area("#f2f4f6", [10.6, -2], [10.6, -10], [12.2, -14], [13.8, -10], [13.8, -2]), area("#e74c3c", [9.2, 0], [10.6, -4], [13.8, -4], [15.2, 0])],
    [area("#4fb3d9", [-11.4, 0], [-11.4, -9], [-8.6, -11.4], [-5.8, -9], [-5.8, 0]), box("#a8e2f4", -9.2, 1.2, 8)],
    [dot("#8fd6ee", -13, -1.4, 2.8), box("#3a86b5", -15, 4, 1.4)],
  ],
];

/** Citizens per part a city shows beyond the first two. */
const CITIZENS_PER_PART = 3;

/** Skyline of a city of this size in the given age (1 is the first). */
export function citySkyline(epoch: number, population: number): SkylineShape[] {
  const parts = AGES[Math.min(AGES.length, Math.max(1, epoch)) - 1]!;
  const shown = Math.min(parts.length, 1 + Math.ceil((population - 1) / CITIZENS_PER_PART));
  return parts.slice(0, shown).flat();
}
