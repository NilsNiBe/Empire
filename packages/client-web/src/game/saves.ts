import {
  createSaveGame,
  parseSaveGame,
  serializeSaveGame,
  SAVE_FORMAT_VERSION,
  type GameState,
  type LoadResult,
  type Mod,
} from "@empire/engine";
import type { SaveSlotInfo, SaveStorage } from "../platform";

/** Slot written automatically at every end of turn. */
export const AUTOSAVE_ID = "autosave";

export function currentPlayerName(state: GameState): string {
  return state.players.find((p) => p.id === state.currentPlayerId)?.name ?? state.currentPlayerId;
}

export function defaultSaveName(state: GameState): string {
  return `Turn ${state.turn} – ${currentPlayerName(state)}`;
}

export type SlotSpec = { readonly id: string; readonly name: string; readonly autosave: boolean };

export async function storeGame(
  storage: SaveStorage,
  state: GameState,
  scenarioId: string,
  slot: SlotSpec,
  now: Date = new Date(),
  mods: readonly Mod[] = [],
): Promise<SaveSlotInfo> {
  const savedAt = now.toISOString();
  const info: SaveSlotInfo = { ...slot, savedAt, turn: state.turn, currentPlayerName: currentPlayerName(state) };
  await storage.save(info, serializeSaveGame(createSaveGame(state, scenarioId, savedAt, mods)));
  return info;
}

export type RestoreResult =
  | { readonly ok: true; readonly state: GameState; readonly mods: readonly Mod[] }
  | { readonly ok: false; readonly message: string };

export async function restoreGame(storage: SaveStorage, id: string): Promise<RestoreResult> {
  const data = await storage.load(id);
  if (data === null) return { ok: false, message: "This save no longer exists." };
  const result = parseSaveGame(data);
  return result.ok
    ? { ok: true, state: result.save.state, mods: result.save.mods ?? [] }
    : { ok: false, message: describeLoadProblem(result) };
}

export function describeLoadProblem(result: Extract<LoadResult, { ok: false }>): string {
  switch (result.reason) {
    case "invalid-json":
    case "not-a-save":
      return "The save is damaged and cannot be loaded.";
    case "unsupported-version":
      return result.formatVersion > SAVE_FORMAT_VERSION
        ? `The save was made with a newer version of the game (format ${result.formatVersion}).`
        : `The save format ${result.formatVersion} is no longer supported.`;
  }
}

/** A save file to pass to another player (play by file / e-mail). */
export function exportGame(
  state: GameState,
  scenarioId: string,
  mods: readonly Mod[],
  now: Date = new Date(),
): { name: string; content: string } {
  const player = currentPlayerName(state).toLowerCase().replace(/[^a-z0-9]+/g, "-");
  return {
    name: `empire-turn-${state.turn}-${player}.json`,
    content: serializeSaveGame(createSaveGame(state, scenarioId, now.toISOString(), mods)),
  };
}

/** Reads a save file exported by exportGame (or any save game JSON). */
export function importGame(content: string): RestoreResult {
  const result = parseSaveGame(content);
  return result.ok
    ? { ok: true, state: result.save.state, mods: result.save.mods ?? [] }
    : { ok: false, message: describeLoadProblem(result) };
}

/** New slot id for a manual save. */
export function newSlotId(now: Date = new Date()): string {
  return `save-${now.getTime()}`;
}
