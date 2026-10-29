import { hexDistance, hexKey, hexToOffset, offsetToHex, parseHexKey, type Hex, type OffsetCoord } from "./hex";
import type { TerrainRules, TerrainType } from "./terrain";

type OffsetPair = readonly [number, number];

/** Map as authored in JSON (packages/data/maps). */
export type MapDefinition = {
  readonly id: string;
  readonly name: string;
  readonly width: number;
  readonly height: number;
  /** One string per row, one terrain symbol per column (odd-r layout). */
  readonly rows: readonly string[];
  /** Each river is a list of edges; an edge separates two adjacent tiles. */
  readonly rivers: readonly (readonly (readonly [OffsetPair, OffsetPair])[])[];
  /** Resource deposits on tiles. */
  readonly resources?: readonly { readonly at: OffsetPair; readonly id: string }[];
  /** Each railway is a line of adjacent tiles. */
  readonly railways?: readonly (readonly OffsetPair[])[];
};

export type Tile = {
  readonly hex: Hex;
  readonly terrainId: string;
};

/** Validated, engine-ready map. Plain data, JSON-serializable. */
export type GameMap = {
  readonly id: string;
  readonly name: string;
  readonly width: number;
  readonly height: number;
  /** Row-major: index = row * width + col. */
  readonly tiles: readonly Tile[];
  /** Keys from edgeKey(); value is always true. */
  readonly riverEdges: Readonly<Record<string, true>>;
  /** Track between adjacent hexes, keyed like riverEdges. */
  readonly railEdges: Readonly<Record<string, true>>;
  /** Resource id per hex (resources.ts). */
  readonly resources: Readonly<Record<string, string>>;
};

export class MapValidationError extends Error {
  override name = "MapValidationError";
}

/** Order-independent key for the edge between two hexes. */
export function edgeKey(a: Hex, b: Hex): string {
  const ka = hexKey(a);
  const kb = hexKey(b);
  return ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
}

export function parseEdgeKey(key: string): [Hex, Hex] {
  const parts = key.split("|");
  if (parts.length !== 2) throw new Error(`Invalid edge key: "${key}"`);
  return [parseHexKey(parts[0]!), parseHexKey(parts[1]!)];
}

export function loadMap(def: MapDefinition, rules: TerrainRules): GameMap {
  const bySymbol = new Map<string, TerrainType>();
  for (const terrain of rules.terrains) {
    if (bySymbol.has(terrain.symbol)) {
      throw new MapValidationError(`Duplicate terrain symbol "${terrain.symbol}"`);
    }
    bySymbol.set(terrain.symbol, terrain);
  }

  if (def.rows.length !== def.height) {
    throw new MapValidationError(`Map "${def.id}" has ${def.rows.length} rows, expected ${def.height}`);
  }

  const tiles: Tile[] = [];
  def.rows.forEach((line, row) => {
    if (line.length !== def.width) {
      throw new MapValidationError(`Map "${def.id}" row ${row} has ${line.length} columns, expected ${def.width}`);
    }
    for (let col = 0; col < def.width; col++) {
      const symbol = line[col]!;
      const terrain = bySymbol.get(symbol);
      if (!terrain) {
        throw new MapValidationError(`Map "${def.id}" has unknown terrain symbol "${symbol}" at col ${col}, row ${row}`);
      }
      tiles.push({ hex: offsetToHex({ col, row }), terrainId: terrain.id });
    }
  });

  const inBounds = ({ col, row }: OffsetCoord) => col >= 0 && col < def.width && row >= 0 && row < def.height;
  const riverEdges: Record<string, true> = {};
  for (const river of def.rivers) {
    for (const [[colA, rowA], [colB, rowB]] of river) {
      const a = { col: colA, row: rowA };
      const b = { col: colB, row: rowB };
      if (!inBounds(a) || !inBounds(b)) {
        throw new MapValidationError(`River edge [${colA},${rowA}]-[${colB},${rowB}] is outside map "${def.id}"`);
      }
      const ha = offsetToHex(a);
      const hb = offsetToHex(b);
      if (hexDistance(ha, hb) !== 1) {
        throw new MapValidationError(`River edge [${colA},${rowA}]-[${colB},${rowB}] does not join adjacent tiles`);
      }
      riverEdges[edgeKey(ha, hb)] = true;
    }
  }

  const railEdges: Record<string, true> = {};
  for (const railway of def.railways ?? []) {
    for (let i = 1; i < railway.length; i++) {
      const [colA, rowA] = railway[i - 1]!;
      const [colB, rowB] = railway[i]!;
      const a = { col: colA, row: rowA };
      const b = { col: colB, row: rowB };
      if (!inBounds(a) || !inBounds(b)) {
        throw new MapValidationError(`Railway [${colA},${rowA}]-[${colB},${rowB}] is outside map "${def.id}"`);
      }
      if (hexDistance(offsetToHex(a), offsetToHex(b)) !== 1) {
        throw new MapValidationError(`Railway [${colA},${rowA}]-[${colB},${rowB}] does not join adjacent tiles`);
      }
      railEdges[edgeKey(offsetToHex(a), offsetToHex(b))] = true;
    }
  }

  const resources: Record<string, string> = {};
  for (const { at, id } of def.resources ?? []) {
    const offset = { col: at[0], row: at[1] };
    if (!inBounds(offset)) throw new MapValidationError(`Resource ${id} at [${at[0]},${at[1]}] is outside map "${def.id}"`);
    resources[hexKey(offsetToHex(offset))] = id;
  }

  return { id: def.id, name: def.name, width: def.width, height: def.height, tiles, riverEdges, railEdges, resources };
}

export function isOnMap(map: GameMap, h: Hex): boolean {
  const { col, row } = hexToOffset(h);
  return col >= 0 && col < map.width && row >= 0 && row < map.height;
}

export function getTile(map: GameMap, h: Hex): Tile | undefined {
  if (!isOnMap(map, h)) return undefined;
  const { col, row } = hexToOffset(h);
  return map.tiles[row * map.width + col];
}

export function hasRiverBetween(map: GameMap, a: Hex, b: Hex): boolean {
  return map.riverEdges[edgeKey(a, b)] === true;
}
