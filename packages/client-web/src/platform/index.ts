import { createIndexedDbSaveStorage } from "./indexedDbSaveStorage";
import { createMemorySaveStorage } from "./memorySaveStorage";
import type { SaveStorage } from "./SaveStorage";

export type { SaveSlotInfo, SaveStorage } from "./SaveStorage";

/** Services the host platform provides to the game. */
export type Platform = {
  readonly saves: SaveStorage;
  /** False when saves are only kept in memory (lost on reload). */
  readonly persistentSaves: boolean;
};

/** Browser platform. A desktop/Steam build would provide its own createPlatform. */
export function createBrowserPlatform(): Platform {
  if (typeof indexedDB !== "undefined") {
    return { saves: createIndexedDbSaveStorage(), persistentSaves: true };
  }
  return { saves: createMemorySaveStorage(), persistentSaves: false };
}
