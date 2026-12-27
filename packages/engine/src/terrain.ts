export type TerrainType = {
  readonly id: string;
  readonly name: string;
  /** Single character used in map definition rows. */
  readonly symbol: string;
  readonly moveCost: number;
  readonly defenseBonusPercent: number;
  /** Production per turn when a citizen of a neighboring city works the tile (population.ts). */
  readonly productionYield: number;
  /** Food per turn when a citizen works the tile. */
  readonly foodYield?: number;
  /** Sea: only ships, aircraft and embarked land units get there (domain.ts). */
  readonly water?: boolean;
  /** Blocks lines of sight passing through the tile (design doc 7.1), e.g. mountains. */
  readonly blocksSight?: boolean;
  /** Extra sight for units standing on this terrain (hills, mountains). */
  readonly sightBonus?: number;
};

export type TerrainRules = {
  readonly terrains: readonly TerrainType[];
  readonly riverCrossingExtraCost: number;
  /** Movement points a land unit needs for every hex of water. */
  readonly embarkedMoveCost: number;
  /** Space points a player may move by rail per turn (rail.ts). */
  readonly railCapacityPerTurn: number;
};
