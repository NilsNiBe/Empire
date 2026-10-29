/**
 * Platform service for save games (see ARCHITECTURE.md, platform layer).
 *
 * The game only talks to this interface. The browser build stores saves in
 * IndexedDB; a desktop/Steam build can provide a file or Steam Cloud
 * implementation without touching game or engine code.
 */

/** Metadata shown in the save list, stored next to the save data. */
export type SaveSlotInfo = {
  readonly id: string;
  readonly name: string;
  /** ISO 8601 timestamp. */
  readonly savedAt: string;
  readonly turn: number;
  readonly currentPlayerName: string;
  readonly autosave: boolean;
};

export interface SaveStorage {
  /** All saves, newest first. */
  list(): Promise<SaveSlotInfo[]>;
  /** Creates or overwrites the slot `info.id`. `data` is the serialized save game. */
  save(info: SaveSlotInfo, data: string): Promise<void>;
  /** Serialized save game, or null if the slot does not exist. */
  load(id: string): Promise<string | null>;
  remove(id: string): Promise<void>;
}

export function sortNewestFirst(infos: SaveSlotInfo[]): SaveSlotInfo[] {
  return infos.sort((a, b) => b.savedAt.localeCompare(a.savedAt));
}
