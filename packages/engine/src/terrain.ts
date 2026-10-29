export type TerrainType = {
  readonly id: string;
  readonly name: string;
  /** Single character used in map definition rows. */
  readonly symbol: string;
  readonly moveCost: number;
  readonly defenseBonusPercent: number;
};

export type TerrainRules = {
  readonly terrains: readonly TerrainType[];
  readonly riverCrossingExtraCost: number;
};
