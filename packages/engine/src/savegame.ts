import type { Mod } from "./mods";
import type { GameState } from "./state";
import { ENGINE_VERSION } from "./version";

/**
 * Versioned save game format (design doc 12.1). Plain JSON, so saves can be
 * stored anywhere (IndexedDB, files, cloud) and read by other implementations.
 *
 * When GameState changes incompatibly: increase SAVE_FORMAT_VERSION and add a
 * migration from the previous version to MIGRATIONS.
 */
export const SAVE_FORMAT_VERSION = 23;

export type SaveGame = {
  readonly formatVersion: number;
  /** Engine that wrote the save; informational. */
  readonly engineVersion: string;
  /** ISO 8601 timestamp, supplied by the caller (the engine has no clock). */
  readonly savedAt: string;
  readonly scenarioId: string;
  /** Mods the game was started with, in full, so a save always loads with the same rules. */
  readonly mods?: readonly Mod[];
  readonly state: GameState;
};

export type LoadResult =
  | { readonly ok: true; readonly save: SaveGame }
  | { readonly ok: false; readonly reason: "invalid-json" | "not-a-save" }
  | { readonly ok: false; readonly reason: "unsupported-version"; readonly formatVersion: number };

/** Points per level when v18 introduced them; fixed, so later balancing does not change old migrations. */
const XP_V18: Readonly<Record<string, number>> = { recruit: 0, regular: 2, veteran: 5, elite: 9 };

/** Size of cities from before v21; fixed for the same reason. */
const POPULATION_V21 = 6;

/** Everything before the industrial age, where games used to begin, and what they could do from the start. */
const KNOWN_V23 = [
  "agriculture", "archery", "mysticism", "masonry", "pottery", "bronze_working", "writing", "horsemanship", "sailing", "iron_working", "currency",
  "mathematics", "engineering", "philosophy", "feudalism", "chivalry", "machinery", "guilds", "theology", "education", "gunpowder", "banking",
  "printing", "navigation", "metallurgy", "administration", "rifling", "railway_engineering",
];
/** Technologies whose units belong to another one since v23. */
const MOVED_V23: Readonly<Record<string, readonly string[]>> = { horsemanship: ["cavalry_tactics"], seafaring: ["steel_ships"] };

/** Research of a game that began in the industrial age, in terms of the technologies of v23. */
function researchV23(r: Record<string, unknown>): Record<string, unknown> {
  const rename = (id: unknown): string[] => (typeof id === "string" ? [...(MOVED_V23[id] ?? [id])] : []);
  const known = new Set([...KNOWN_V23, ...(Array.isArray(r.known) ? r.known.flatMap(rename) : [])]);
  const open = (id: unknown) => rename(id).find((t) => !known.has(t));
  const { goal, ...rest } = r;
  const nextGoal = open(goal);
  return { ...rest, known: [...known], current: open(r.current) ?? null, ...(nextGoal ? { goal: nextGoal } : {}) };
}

/** Upgrades raw save data from version N to N + 1, keyed by N. */
const MIGRATIONS: Readonly<Record<number, (raw: Record<string, unknown>) => Record<string, unknown>>> = {
  // v2 added city objects. Version 1 saves predate them; their city tiles stay unowned.
  1: (raw) => updateState(raw, (state) => ({ cities: {}, ...state })),
  // v3 added city production; existing cities start idle.
  2: (raw) =>
    updateState(raw, (state) => ({ ...state, cities: mapRecord(state.cities, (c) => ({ producing: null, progress: 0, ...c })) })),
  // v4 added city founding; founded ids continue after the existing cities.
  3: (raw) =>
    updateState(raw, (state) => ({ nextCityId: (isRecord(state.cities) ? Object.keys(state.cities).length : 0) + 1, ...state })),
  // v5 added the victory condition.
  4: (raw) => updateState(raw, (state) => ({ defeatedPlayerIds: [], winnerId: null, ...state })),
  // v6 added technologies; nothing researched yet.
  5: (raw) => updateState(raw, (state) => ({ research: {}, ...state })),
  // v7 added fortifications and holding position.
  6: (raw) =>
    updateState(raw, (state) => ({ fortifications: {}, ...state, units: mapRecord(state.units, (u) => ({ holding: false, ...u })) })),
  // v8 added supply and depots.
  7: (raw) => updateState(raw, (state) => ({ depots: {}, ...state, units: mapRecord(state.units, (u) => ({ supply: "full", ...u })) })),
  // v9 added railways.
  8: (raw) =>
    updateState(raw, (state) => ({
      railCapacityUsed: 0,
      ...state,
      map: isRecord(state.map) ? { railEdges: {}, ...state.map } : state.map,
    })),
  // v10 added the treasury and province seats.
  9: (raw) =>
    updateState(raw, (state) => ({ treasury: {}, ...state, cities: mapRecord(state.cities, (c) => ({ provinceSeat: false, ...c })) })),
  // v11 added infrastructure projects and city governors.
  10: (raw) =>
    updateState(raw, (state) => ({
      projects: {},
      nextProjectId: 1,
      ...state,
      cities: mapRecord(state.cities, (c) => ({ governor: false, ...c })),
    })),
  // v12 added stability, culture and loyalty.
  11: (raw) =>
    updateState(raw, (state) => ({
      ...state,
      cities: mapRecord(state.cities, (c) => ({ originalOwnerId: c.ownerId, loyalty: 100, culture: 0, crisisTurns: 0, ...c })),
    })),
  // v13 added resources.
  12: (raw) => updateState(raw, (state) => ({ ...state, map: isRecord(state.map) ? { resources: {}, ...state.map } : state.map })),
  // v14 added governments and wonders.
  13: (raw) => updateState(raw, (state) => ({ governments: {}, wonders: {}, ...state })),
  // v15 added diplomacy.
  14: (raw) =>
    updateState(raw, (state) => ({
      diplomacy: {},
      proposals: [],
      victoryCondition: state.winnerId ? "conquest" : null,
      ...state,
    })),
  // v16 added historical events.
  15: (raw) => updateState(raw, (state) => ({ activeEvents: [], pastEventIds: [], ...state })),
  // v17 added the memory of declined treaties.
  16: (raw) => updateState(raw, (state) => ({ refusals: {}, ...state })),
  // v18 added experience points; units keep their level with no points towards the next.
  17: (raw) =>
    updateState(raw, (state) => ({ ...state, units: mapRecord(state.units, (u) => ({ xp: XP_V18[String(u.experience)] ?? 0, ...u })) })),
  // v19 added difficulty levels.
  18: (raw) => updateState(raw, (state) => ({ difficulty: "normal", ...state })),
  // v20 added torn-up railways.
  19: (raw) => updateState(raw, (state) => ({ brokenRails: {}, ...state })),
  // v21 added population. Cities used to work all six hexes around them, so running games keep their production.
  20: (raw) =>
    updateState(raw, (state) => ({ ...state, cities: mapRecord(state.cities, (c) => ({ population: POPULATION_V21, food: 0, ...c })) })),
  // v22 added buildings.
  21: (raw) => updateState(raw, (state) => ({ ...state, cities: mapRecord(state.cities, (c) => ({ buildings: [], ...c })) })),
  // v23 added the ages before the industrial one; games already running have them behind them.
  22: (raw) =>
    updateState(raw, (state) => {
      const players = Array.isArray(state.players) ? state.players.flatMap((p) => (isRecord(p) ? [String(p.id)] : [])) : [];
      const research = isRecord(state.research) ? state.research : {};
      const start = { known: [], current: null, progress: 0 };
      return { ...state, research: Object.fromEntries(players.map((id) => [id, researchV23(isRecord(research[id]) ? research[id] : start)])) };
    }),
};

function updateState(raw: Record<string, unknown>, update: (state: Record<string, unknown>) => Record<string, unknown>) {
  return isRecord(raw.state) ? { ...raw, state: update(raw.state) } : raw;
}

function mapRecord(value: unknown, update: (entry: Record<string, unknown>) => Record<string, unknown>): unknown {
  if (!isRecord(value)) return value;
  return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, isRecord(v) ? update(v) : v]));
}

export function createSaveGame(
  state: GameState,
  scenarioId: string,
  savedAt: string,
  mods: readonly Mod[] = [],
): SaveGame {
  const base = { formatVersion: SAVE_FORMAT_VERSION, engineVersion: ENGINE_VERSION, savedAt, scenarioId };
  return mods.length > 0 ? { ...base, mods, state } : { ...base, state };
}

export function serializeSaveGame(save: SaveGame): string {
  return JSON.stringify(save);
}

export function parseSaveGame(json: string): LoadResult {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    return { ok: false, reason: "invalid-json" };
  }
  if (!isRecord(raw) || typeof raw.formatVersion !== "number") return { ok: false, reason: "not-a-save" };

  let version = raw.formatVersion;
  if (!Number.isInteger(version) || version < 1 || version > SAVE_FORMAT_VERSION) {
    return { ok: false, reason: "unsupported-version", formatVersion: version };
  }
  let data: Record<string, unknown> = raw;
  while (version < SAVE_FORMAT_VERSION) {
    const migrate = MIGRATIONS[version];
    if (!migrate) return { ok: false, reason: "unsupported-version", formatVersion: raw.formatVersion };
    data = migrate(data);
    version += 1;
  }

  if (!looksLikeSave(data)) return { ok: false, reason: "not-a-save" };
  return { ok: true, save: data as unknown as SaveGame };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Structural sanity check; deep validation would duplicate the type definitions. */
function looksLikeSave(data: Record<string, unknown>): boolean {
  const state = data.state;
  return (
    typeof data.scenarioId === "string" &&
    typeof data.savedAt === "string" &&
    isRecord(state) &&
    isRecord(state.map) &&
    Array.isArray(state.players) &&
    isRecord(state.units) &&
    isRecord(state.cities) &&
    typeof state.turn === "number" &&
    typeof state.currentPlayerId === "string" &&
    typeof state.rngState === "number"
  );
}
