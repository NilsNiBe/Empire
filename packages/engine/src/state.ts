import type { BuildingRules } from "./buildings";
import type { City, CityRules } from "./cities";
import { hexKey, type Hex } from "./hex";
import { getTile, type GameMap } from "./map";
import type { CombatRules } from "./combat";
import type { EconomyRules } from "./economy";
import type { HexKey } from "./hex";
import type { RailProject } from "./infrastructure";
import type { TurnRecord } from "./history";
import type { Knowledge } from "./knowledge";
import type { CivilizationRules, GovernmentRules, WonderRules } from "./civics";
import type { DifficultyRules } from "./difficulty";
import type { DiplomacyRules, Proposal, Relation } from "./diplomacy";
import type { ResourceRules } from "./resources";
import type { VictoryCondition } from "./victory";
import type { ActiveEvent, ClimateRules, EventRules } from "./world";
import type { StabilityRules } from "./stability";
import type { SupplyRules } from "./supply";
import type { PlayerResearch, TechnologyRules } from "./technology";
import type { TerrainRules } from "./terrain";
import { getUnitType, RuleError, type Experience, type Unit, type UnitRules } from "./units";

export type Player = {
  readonly id: string;
  readonly name: string;
  /** Civilization with its trait and unique units (civics.ts). */
  readonly civilizationId?: string;
  /** Color for clients to draw the player in; no rule looks at it. */
  readonly color?: string;
  /** Who plays this side; missing means human (hotseat). The engine itself does not care. */
  readonly controller?: "human" | "ai";
};

/** Hands a side to a human or the AI (game setup, not a game action). */
export function setController(state: GameState, playerId: string, controller: "human" | "ai"): GameState {
  return { ...state, players: state.players.map((p) => (p.id === playerId ? { ...p, controller } : p)) };
}

export function isAiPlayer(state: GameState, playerId: string): boolean {
  return state.players.find((p) => p.id === playerId)?.controller === "ai";
}

/** Complete game state. Plain data, JSON-serializable. */
export type GameState = {
  readonly map: GameMap;
  readonly players: readonly Player[];
  readonly units: Readonly<Record<string, Unit>>;
  readonly cities: Readonly<Record<string, City>>;
  /** Fortification level per hex (fortification.ts); missing hexes are unfortified. */
  readonly fortifications: Readonly<Record<HexKey, number>>;
  /** Supply depots per hex with their owner (supply.ts). */
  readonly depots: Readonly<Record<HexKey, string>>;
  /** Torn-up railway segments, keyed like map.railEdges (sabotage.ts). */
  readonly brokenRails: Readonly<Record<string, true>>;
  /** Counter for deterministic unit ids ("u1", "u2", ...). */
  readonly nextUnitId: number;
  /** Counter for ids of founded cities ("c1", "c2", ...); ids taken by the scenario are skipped. */
  readonly nextCityId: number;
  /** Space points moved by rail in the current turn (rail.ts). */
  readonly railCapacityUsed: number;
  /** Starts at 1 and increases once every player has ended their turn. */
  readonly turn: number;
  /** Player whose turn it is (alternating turns, design doc 5.3). */
  readonly currentPlayerId: string;
  /** Random generator state (see rng.ts). */
  readonly rngState: number;
  /** Running infrastructure projects (infrastructure.ts). */
  readonly projects: Readonly<Record<string, RailProject>>;
  readonly nextProjectId: number;
  /** Government per player id; missing players have the starting government (civics.ts). */
  readonly governments: Readonly<Record<string, string>>;
  /** Built wonders by id, with the city that holds them. */
  readonly wonders: Readonly<Record<string, { readonly cityId: string }>>;
  /** Relations by relationKey (diplomacy.ts); missing pairs are at war. */
  readonly diplomacy: Readonly<Record<string, Relation>>;
  /** Historical events in force (world.ts) and all that have happened. */
  readonly activeEvents: readonly ActiveEvent[];
  readonly pastEventIds: readonly string[];
  /** Explored hexes and enemies seen lately per player id (knowledge.ts); without it everybody knows the whole map. */
  readonly knowledge?: Readonly<Record<string, Knowledge>>;
  /** How the players stood after every round, for the review at the end (history.ts). */
  readonly history?: readonly TurnRecord[];
  /** Treaty proposals waiting for an answer. */
  readonly proposals: readonly Proposal[];
  /** Turn in which a treaty was last declined or ignored (diplomacy.ts). */
  readonly refusals: Readonly<Record<string, number>>;
  /** Gold per player id (economy.ts). */
  readonly treasury: Readonly<Record<string, number>>;
  /** Research per player id (technology.ts); missing players have researched nothing. */
  readonly research: Readonly<Record<string, PlayerResearch>>;
  /** Players out of the game (victory.ts); their turns are skipped. */
  readonly defeatedPlayerIds: readonly string[];
  /** Difficulty level (difficulty.ts); concerns AI players only. */
  readonly difficulty: string;
  /** Set once the game is decided; no further actions are accepted. */
  readonly winnerId: string | null;
  /** How the game was won (victory.ts). */
  readonly victoryCondition: VictoryCondition | null;
};

/** Static rule data loaded from packages/data. Not part of the saved state. */
export type GameRules = {
  readonly terrain: TerrainRules;
  readonly units: UnitRules;
  readonly combat: CombatRules;
  readonly cities: CityRules;
  readonly buildings: BuildingRules;
  readonly technologies: TechnologyRules;
  readonly supply: SupplyRules;
  readonly economy: EconomyRules;
  readonly stability: StabilityRules;
  readonly resources: ResourceRules;
  readonly governments: GovernmentRules;
  readonly wonders: WonderRules;
  readonly civilizations: CivilizationRules;
  readonly diplomacy: DiplomacyRules;
  readonly climate: ClimateRules;
  readonly events: EventRules;
  readonly difficulty: DifficultyRules;
};

export function createGameState(map: GameMap, players: readonly Player[], seed = 1): GameState {
  const first = players[0];
  if (!first) throw new RuleError("A game needs at least one player");
  return { map, players, units: {}, cities: {}, fortifications: {}, depots: {}, brokenRails: {}, nextUnitId: 1, nextCityId: 1, railCapacityUsed: 0, turn: 1, currentPlayerId: first.id, rngState: seed >>> 0, research: {}, treasury: {}, governments: {}, wonders: {}, diplomacy: {}, proposals: [], refusals: {}, activeEvents: [], pastEventIds: [], projects: {}, nextProjectId: 1, defeatedPlayerIds: [], difficulty: "normal", winnerId: null, victoryCondition: null };
}

/** Units on a hex in stable order (by creation). */
const unitsByHex = new WeakMap<GameState["units"], ReadonlyMap<string, readonly Unit[]>>();

/** Units on a hex, the oldest first. Asked for all the time, so every set of units is sorted by hex only once. */
export function unitsAt(state: GameState, h: Hex): Unit[] {
  let index = unitsByHex.get(state.units);
  if (!index) {
    const byHex = new Map<string, Unit[]>();
    for (const unit of Object.values(state.units)) {
      const key = hexKey(unit.hex);
      const there = byHex.get(key);
      if (there) there.push(unit);
      else byHex.set(key, [unit]);
    }
    for (const units of byHex.values()) units.sort((a, b) => unitNumber(a.id) - unitNumber(b.id));
    unitsByHex.set(state.units, (index = byHex));
  }
  return [...(index.get(hexKey(h)) ?? [])];
}

export function usedSpace(state: GameState, rules: GameRules, h: Hex, ignoreUnitId?: string): number {
  return unitsAt(state, h)
    .filter((u) => u.id !== ignoreUnitId)
    .reduce((sum, u) => sum + getUnitType(rules.units, u.typeId).spaceCost, 0);
}

export type FitResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly reason: "off-map" }
  | { readonly ok: false; readonly reason: "enemy-occupied"; readonly occupantOwnerId: string }
  | { readonly ok: false; readonly reason: "no-space"; readonly needed: number; readonly free: number };

/**
 * Whether a unit of `typeId` owned by `ownerId` may end its move on `h`.
 * Pass `ignoreUnitId` when checking a unit that is already on that hex.
 */
export function canFit(
  state: GameState,
  rules: GameRules,
  typeId: string,
  ownerId: string,
  h: Hex,
  ignoreUnitId?: string,
): FitResult {
  if (!getTile(state.map, h)) return { ok: false, reason: "off-map" };
  const others = unitsAt(state, h).filter((u) => u.id !== ignoreUnitId);
  const enemy = others.find((u) => u.ownerId !== ownerId);
  if (enemy) return { ok: false, reason: "enemy-occupied", occupantOwnerId: enemy.ownerId };
  const needed = getUnitType(rules.units, typeId).spaceCost;
  const free = rules.units.hexCapacity - usedSpace(state, rules, h, ignoreUnitId);
  if (needed > free) return { ok: false, reason: "no-space", needed, free };
  return { ok: true };
}

export type UnitSpec = {
  readonly ownerId: string;
  readonly typeId: string;
  readonly hex: Hex;
  readonly currentHp?: number;
  readonly experience?: Experience;
};

/** Adds a new unit, e.g. for scenario setup. Throws RuleError if it does not fit. */
export function placeUnit(state: GameState, rules: GameRules, spec: UnitSpec): GameState {
  if (!state.players.some((p) => p.id === spec.ownerId)) {
    throw new RuleError(`Unknown player "${spec.ownerId}"`);
  }
  const type = getUnitType(rules.units, spec.typeId);
  const fit = canFit(state, rules, spec.typeId, spec.ownerId, spec.hex);
  if (!fit.ok) {
    throw new RuleError(`Cannot place ${spec.typeId} at ${hexKey(spec.hex)}: ${fit.reason}`);
  }
  const currentHp = spec.currentHp ?? type.maxHp;
  if (currentHp <= 0 || currentHp > type.maxHp) {
    throw new RuleError(`Invalid HP ${currentHp} for ${spec.typeId} (max ${type.maxHp})`);
  }
  const experience = spec.experience ?? "recruit";
  const unit: Unit = {
    id: `u${state.nextUnitId}`,
    ownerId: spec.ownerId,
    typeId: spec.typeId,
    hex: spec.hex,
    currentHp,
    movesLeft: type.movementPoints,
    experience,
    xp: rules.combat.experience.thresholds[experience],
    holding: false,
    supply: "full",
  };
  return { ...state, units: { ...state.units, [unit.id]: unit }, nextUnitId: state.nextUnitId + 1 };
}

function unitNumber(id: string): number {
  return Number(id.slice(1));
}
