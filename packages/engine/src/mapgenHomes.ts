import { hexDistance, hexesInRange, hexKey, hexNeighbors, hexToOffset, offsetToHex, type Hex } from "./hex";
import type { MapDefinition } from "./map";
import { nextRandom } from "./rng";
import type { ScenarioDefinition } from "./scenario";
import { RuleError } from "./units";

/**
 * Random maps for three or four players. A rotation that maps every player on
 * the next one does not exist on a rectangle, so fairness comes from the homes:
 * all players get the same piece of land, turned to face the middle of the map.
 * What lies between the homes is random.
 */

export type Patch = { readonly symbol: string; readonly share: number; readonly radius: number };
type Cell = readonly [number, number];

/** Share of an island map covered by land besides the homes. */
const ISLANDS: Patch = { symbol: ".", share: 0.3, radius: 3 };
const LAKES: Patch = { symbol: "~", share: 0.15, radius: 3 };

/** Water smaller than this becomes land on island maps. */
const SMALLEST_SEA = 15;

/** Homes are this far from the edge of the map, so none of them is cut off. */
const MARGIN = 3;
const HOME_RADIUS = 3;
const CITY_DISTANCE = 4;
/** Smallest maps for three and for four players on which the homes do not overlap. */
const MIN_SIZE: Readonly<Record<number, { readonly width: number; readonly height: number }>> = {
  2: { width: 24, height: 16 },
  3: { width: 24, height: 16 },
  4: { width: 30, height: 18 },
};

/** Turns a direction by 60° steps. */
function turn(h: Hex, times: number): Hex {
  let result = h;
  for (let i = 0; i < times; i++) result = { q: -result.r, r: result.q + result.r };
  return result;
}

const add = (a: Hex, b: Hex): Hex => ({ q: a.q + b.q, r: a.r + b.r });

export function generateHomes(
  { width, height, seed, sea }: { readonly width: number; readonly height: number; readonly seed: number; readonly sea?: "lakes" | "islands" },
  players: ScenarioDefinition["players"],
  patches: readonly Patch[],
  tilesPerResource: number,
): { readonly map: MapDefinition; readonly scenario: ScenarioDefinition } {
  const min = MIN_SIZE[players.length];
  if (!min) throw new RuleError(`No maps for ${players.length} players`);
  if (width < min.width || height < min.height) {
    throw new RuleError(`Maps for ${players.length} players need at least ${min.width} columns and ${min.height} rows`);
  }
  let rng = seed >>> 0;
  const random = () => {
    const r = nextRandom(rng);
    rng = r.state;
    return r.value;
  };
  const between = (min: number, max: number) => min + Math.floor(random() * (max - min + 1));
  const pick = <T>(items: readonly T[]): T => items[Math.floor(random() * items.length)]!;
  const cellOf = (h: Hex): Cell => {
    const { col, row } = hexToOffset(h);
    return [col, row];
  };
  const inside = ([col, row]: Cell) => col >= 0 && col < width && row >= 0 && row < height;
  const grid: string[][] = Array.from({ length: height }, () => Array.from({ length: width }, () => (sea === "islands" ? "~" : ".")));
  const paint = (h: Hex, symbol: string) => {
    const [col, row] = cellOf(h);
    if (inside([col, row])) grid[row]![col] = symbol;
  };

  const onLand = (h: Hex) => {
    const [col, row] = cellOf(h);
    return inside([col, row]) && grid[row]![col] !== "~";
  };
  const water = sea === "islands" ? [ISLANDS] : sea === "lakes" ? [LAKES] : [];
  for (const { symbol, share, radius } of [...water, ...patches]) {
    // Hills and woods only grow on land, so there are fewer of them on islands.
    const shapesSea = symbol === "~" || symbol === ".";
    let left = Math.round(width * height * share * (sea === "islands" && !shapesSea ? 0.4 : 1));
    for (let tries = 0; left > 0 && tries < 5000; tries++) {
      const center = offsetToHex({ col: between(0, width - 1), row: between(0, height - 1) });
      for (const h of hexesInRange(center, between(0, radius))) {
        if (left <= 0 || !inside(cellOf(h)) || (!shapesSea && !onLand(h)) || random() < 0.25) continue;
        paint(h, symbol);
        left--;
      }
    }
  }

  /** Ponds are no use on a map of islands: harbors there would lead nowhere. */
  const fillPonds = () => {
    const seen = new Set<string>();
    for (let row = 0; row < height; row++) {
      for (let col = 0; col < width; col++) {
        const start = offsetToHex({ col, row });
        if (grid[row]![col] !== "~" || seen.has(hexKey(start))) continue;
        const pond = [start];
        seen.add(hexKey(start));
        for (const h of pond) {
          for (const n of hexNeighbors(h)) {
            const [c, r] = cellOf(n);
            if (seen.has(hexKey(n)) || !inside([c, r]) || grid[r]![c] !== "~") continue;
            seen.add(hexKey(n));
            pond.push(n);
          }
        }
        if (pond.length < SMALLEST_SEA) for (const h of pond) paint(h, ".");
      }
    }
  };

  // One home, drawn around the origin, where the settlers start, with a good place for a second city in direction (1, 0).
  const second: Hex = { q: CITY_DISTANCE, r: 0 };
  const land = [...new Map([...hexesInRange({ q: 0, r: 0 }, HOME_RADIUS), ...hexesInRange(second, 2)].map((h) => [hexKey(h), h])).values()];
  const weights = [...patches.map((p) => ({ symbol: p.symbol, share: p.share }))];
  const home = land.map((at) => {
    let roll = random();
    const symbol = weights.find((w) => (roll -= w.share) < 0)?.symbol ?? ".";
    return { at, symbol };
  });
  const startRing = hexNeighbors({ q: 0, r: 0 });
  const free = new Map(land.map((h) => [hexKey(h), h]));
  for (const h of [{ q: 0, r: 0 }, second]) free.delete(hexKey(h));
  const take = (options: readonly Hex[]): Hex => {
    const at = pick(options.filter((h) => free.has(hexKey(h))));
    free.delete(hexKey(at));
    return at;
  };
  const deposits = [
    { id: "horses", at: take(startRing) },
    { id: "iron", at: take(hexNeighbors(second)) },
    { id: "oil", at: take([...startRing, ...hexNeighbors(second)]) },
    { id: "luxury", at: take([...free.values()].filter((h) => hexDistance(h, { q: 0, r: 0 }) === 2)) },
  ];
  const open = take(startRing);

  const corners: Cell[] = [
    [MARGIN, MARGIN],
    [width - 1 - MARGIN, height - 1 - MARGIN],
    [width - 1 - MARGIN, MARGIN],
    [MARGIN, height - 1 - MARGIN],
  ];
  const sites = players.length === 2 ? corners.slice(0, 2) : players.length === 3 ? [corners[0]!, corners[2]!, [Math.floor(width / 2), height - 1 - MARGIN] as const] : corners;
  // Who starts where is random as well.
  const shift = between(0, sites.length - 1);
  const middle = offsetToHex({ col: Math.floor(width / 2), row: Math.floor(height / 2) });
  const homes = players.map((player, i) => {
    const [col, row] = sites[(i + shift) % sites.length]!;
    const start = offsetToHex({ col, row });
    const turns = [0, 1, 2, 3, 4, 5].sort((a, b) => hexDistance(add(start, turn(second, a)), middle) - hexDistance(add(start, turn(second, b)), middle) || a - b)[0]!;
    return { player, start, place: (h: Hex) => add(start, turn(h, turns)) };
  });

  for (const { place } of homes) {
    for (const { at, symbol } of home) paint(place(at), symbol);
    for (const h of [open, { q: 0, r: 0 }, second]) paint(place(h), ".");
  }
  if (sea === "islands") fillPonds();
  const resources = homes.flatMap(({ place }, i) =>
    deposits.map(({ id, at }) => ({ at: cellOf(place(at)), id: id === "luxury" ? (i % 2 === 0 ? "wine" : "spices") : id })),
  );
  const settled = (h: Hex) => homes.some(({ start, place }) => hexDistance(h, start) <= HOME_RADIUS || hexDistance(h, place(second)) <= 2);
  const wild = grid.flatMap((line, row) => line.map((_, col) => offsetToHex({ col, row }))).filter((h) => !settled(h) && onLand(h));
  for (let i = 0; i < Math.floor((width * height) / tilesPerResource) && wild.length > 0; i++) {
    const at = wild.splice(Math.floor(random() * wild.length), 1)[0]!;
    resources.push({ at: cellOf(at), id: pick(["horses", "iron", "oil", "oil", "wine", "spices"]) });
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
      rivers: [],
      resources,
      railways: [],
    },
    scenario: {
      id,
      name,
      mapId: id,
      seed,
      players,
      cities: [],
      units: homes.map(({ player, start }) => ({ ownerId: player.id, typeId: "settlers", at: cellOf(start) })),
    },
  };
}
