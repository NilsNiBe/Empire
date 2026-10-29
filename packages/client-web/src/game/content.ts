import { loadMap, type MapDefinition, type TerrainType } from "@empire/engine";
import terrainRules from "@empire/data/terrain.json";
import testMap from "@empire/data/maps/test-map.json";

/** Terrain rules plus client-only display fields from terrain.json. */
export type TerrainDisplay = TerrainType & { readonly color: string };

export const terrainById: Readonly<Record<string, TerrainDisplay>> = Object.fromEntries(
  terrainRules.terrains.map((t) => [t.id, t]),
);

export const riverCrossingExtraCost = terrainRules.riverCrossingExtraCost;

export const testGameMap = loadMap(testMap as unknown as MapDefinition, terrainRules);
