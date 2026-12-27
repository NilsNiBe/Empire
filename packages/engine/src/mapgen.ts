import { hexDistance, hexesInRange, hexLine, hexNeighbors, hexToOffset, offsetToHex, type Hex } from "./hex";
import type { MapDefinition } from "./map";
import { generateHomes, type Patch } from "./mapgenHomes";
import { nextRandom } from "./rng";
import type { ScenarioDefinition } from "./scenario";
import { RuleError } from "./units";

/**
 * Random maps. For more than two players see mapgenHomes.ts; for two, like the Twin Rivers scenario, every map is
 * point-symmetric: the top half is generated and rotated by 180°, so both sides
 * get the same land. The result is an ordinary map and scenario definition;
 * the same options always give the same map.
 */

export type MapOptions = {
  readonly width: number;
  /** Must be even, otherwise the rotation does not fit the hex grid. */
  readonly height: number;
  readonly seed: number;
  /** "lakes": some water in between; "islands": every player starts on an island. */
  readonly sea?: "lakes" | "islands";
};

/** Share of the map that lakes aim for. */
const LAKES: Patch = { symbol: "~", share: 0.2, radius: 3 };

type Cell = readonly [number, number];

export const MAX_PLAYERS = 4;

export const MIN_MAP_WIDTH = 14;
export const MIN_MAP_HEIGHT = 8;

/** Terrain patches: symbol, share of the map they aim for, largest radius. */
const PATCHES: readonly { readonly symbol: string; readonly share: number; readonly radius: number }[] = [
  { symbol: "f", share: 0.16, radius: 2 },
  { symbol: "h", share: 0.12, radius: 1 },
  { symbol: "m", share: 0.06, radius: 1 },
  { symbol: "d", share: 0.05, radius: 1 },
  { symbol: "s", share: 0.04, radius: 1 },
];
/** Tiles per additional resource deposit on each side. */
const TILES_PER_EXTRA_RESOURCE = 90;

export function generateScenario(
  options: MapOptions,
  players: ScenarioDefinition["players"],
): { readonly map: MapDefinition; readonly scenario: ScenarioDefinition } {
  const { width, height, seed } = options;
  if (width < MIN_MAP_WIDTH || height < MIN_MAP_HEIGHT || height % 2 !== 0) {
    throw new RuleError(`Random maps need at least ${MIN_MAP_WIDTH} columns, ${MIN_MAP_HEIGHT} rows and an even number of rows`);
  }
  const [red, blue] = players;
  if ((players.length > 2 || options.sea === "islands") && players.length >= 2 && players.length <= MAX_PLAYERS) return generateHomes(options, players, PATCHES, TILES_PER_EXTRA_RESOURCE);
  if (!red || !blue || players.length !== 2) throw new RuleError(`Random maps need two to ${MAX_PLAYERS} players`);

  let rng = seed >>> 0;
  const random = () => {
    const r = nextRandom(rng);
    rng = r.state;
    return r.value;
  };
  const between = (min: number, max: number) => min + Math.floor(random() * (max - min + 1));
  const pick = <T>(items: readonly T[]): T => items[Math.floor(random() * items.length)]!;
  const mirror = ([col, row]: Cell): Cell => [width - 1 - col, height - 1 - row];
  const inside = ([col, row]: Cell) => col >= 0 && col < width && row >= 0 && row < height;
  const hexOf = ([col, row]: Cell): Hex => offsetToHex({ col, row });
  const cellOf = (h: Hex): Cell => {
    const { col, row } = hexToOffset(h);
    return [col, row];
  };
  const distance = (a: Cell, b: Cell) => hexDistance(hexOf(a), hexOf(b));

  // Every change is made on both halves at once.
  const grid = Array.from({ length: height }, () => Array.from({ length: width }, () => "."));
  const paint = (cell: Cell, symbol: string) => {
    for (const [col, row] of [cell, mirror(cell)]) grid[row]![col] = symbol;
  };
  const symbolAt = ([col, row]: Cell) => grid[row]![col]!;

  for (const { symbol, share, radius } of options.sea === "lakes" ? [LAKES, ...PATCHES] : PATCHES) {
    let left = Math.round((width * height * share) / 2);
    while (left > 0) {
      const center = hexOf([between(0, width - 1), between(0, height / 2 - 1)]);
      for (const h of hexesInRange(center, between(0, radius))) {
        const cell = cellOf(h);
        if (left <= 0 || !inside(cell) || random() < 0.25) continue;
        paint(cell, symbol);
        left--;
      }
    }
  }

  // The capital near the own corner, the second city a few hexes towards the middle.
  const capital: Cell = [between(2, 3), between(1, Math.max(1, Math.floor(height / 2) - 3))];
  const second = pick(
    hexesInRange(hexOf(capital), 5)
      .map(cellOf)
      .filter((c) => c[0] > capital[0] && c[1] >= 1 && c[1] < height - 1 && c[0] < width / 2 - 1)
      .filter((c) => distance(c, capital) >= 3 && distance(c, mirror(c)) >= 6),
  );
  if (!second) throw new RuleError(`No room for two cities per side on a ${width}×${height} map`);

  // Open ground around the capital and between the cities.
  const around = hexNeighbors(hexOf(capital)).map(cellOf).filter(inside);
  const towards = [...around].sort((a, b) => distance(a, second) - distance(b, second));
  const [front, flank] = [towards[0]!, towards[1]!];
  const rear = towards[towards.length - 1]!;
  const outpost = hexNeighbors(hexOf(second))
    .map(cellOf)
    .filter(inside)
    .sort((a, b) => distance(a, capital) - distance(b, capital))[0]!;
  for (const cell of [front, flank, rear, outpost]) paint(cell, ".");
  paint(capital, "C");
  paint(second, "C");
  const railway = hexLine(hexOf(capital), hexOf(second)).map(cellOf);

  // Deposits: the strategic resources right beside the first cities (always usable), a luxury, one contested oil field, extras.
  const resources: { at: Cell; id: string }[] = [];
  const free = (cell: Cell) =>
    symbolAt(cell) !== "C" && symbolAt(cell) !== "~" && !resources.some((r) => distance(r.at, cell) === 0) && distance(cell, mirror(cell)) > 0;
  const cells = grid.flatMap((line, row) => line.map((_, col): Cell => [col, row]));
  const deposit = (id: string, where: (cell: Cell) => boolean) => {
    const options = cells.filter((c) => free(c) && where(c));
    if (options.length === 0) return;
    const at = pick(options);
    resources.push({ at, id }, { at: mirror(at), id: id === "wine" ? "spices" : id === "spices" ? "wine" : id });
  };
  const home = (cell: Cell) => Math.min(distance(cell, capital), distance(cell, second));
  const closerToRed = (cell: Cell) => home(cell) < home(mirror(cell));
  for (const id of ["horses", "iron", "oil"]) deposit(id, (c) => home(c) === 1);
  deposit("wine", (c) => home(c) >= 2 && home(c) <= 4 && closerToRed(c));
  deposit("oil", (c) => distance(c, mirror(c)) >= 1 && distance(c, mirror(c)) <= 5);
  for (let i = 0; i < Math.floor((width * height) / 2 / TILES_PER_EXTRA_RESOURCE); i++) {
    deposit(pick(["horses", "iron", "oil", "wine", "spices"]), (c) => home(c) >= 4 && closerToRed(c));
  }

  // Half of the maps have a river down the middle; between the two middle columns it is symmetric by itself.
  const rivers: MapDefinition["rivers"][number][number][] = [];
  if (random() < 0.5 && width % 2 === 0) {
    const a = width / 2 - 1;
    const b = width / 2;
    for (let row = 0; row < height; row++) {
      rivers.push([[a, row], [b, row]]);
      if (row < height - 1) rivers.push(row % 2 === 0 ? [[b, row], [a, row + 1]] : [[a, row], [b, row + 1]]);
    }
  }

  const id = `random-${width}x${height}-${seed}`;
  const name = `Random map ${width}×${height}`;
  return {
    map: {
      id,
      name,
      width,
      height,
      rows: grid.map((line) => line.join("")),
      rivers: rivers.length > 0 ? [rivers] : [],
      resources,
      railways: [railway, railway.map(mirror)],
    },
    scenario: {
      id,
      name,
      mapId: id,
      seed,
      players,
      cities: [
        { id: "c1", name: "Redhold", ownerId: red.id, at: capital, capital: true },
        { id: "c2", name: "Westford", ownerId: red.id, at: second },

        { id: "c3", name: "Bluecrest", ownerId: blue.id, at: mirror(capital), capital: true },
        { id: "c4", name: "Eastmere", ownerId: blue.id, at: mirror(second) },
      ],
      fortifications: [
        { at: capital, level: 1 },
        { at: mirror(capital), level: 1 },
      ],
      // Armies are built in the cities, as on Twin Rivers.
      units: [
        { ownerId: red.id, typeId: "settlers", at: rear },
        { ownerId: blue.id, typeId: "settlers", at: mirror(rear) },
      ],
    },
  };
}
