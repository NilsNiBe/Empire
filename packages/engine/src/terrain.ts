export type TerrainType = {
  readonly id: string;
  readonly name: string;
  /** Single character used in map definition rows. */
  readonly symbol: string;
  readonly moveCost: number;
  readonly defenseBonusPercent: number;
  /** Production a city gains per turn for each neighboring tile of this terrain. */
  readonly productionYield: number;
  /** Blocks lines of sight passing through the tile (design doc 7.1), e.g. mountains. */
  readonly blocksSight?: boolean;
  /** Extra sight for units standing on this terrain (hills, mountains). */
  readonly sightBonus?: number;
};

export type TerrainRules = {
  readonly terrains: readonly TerrainType[];
  readonly riverCrossingExtraCost: number;
  /** Space points a player may move by rail per turn (rail.ts). */
  readonly railCapacityPerTurn: number;
};
