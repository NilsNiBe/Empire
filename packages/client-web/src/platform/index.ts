import { createIndexedDbSaveStorage } from "./indexedDbSaveStorage";
import { createMemorySaveStorage } from "./memorySaveStorage";
import type { SaveStorage } from "./SaveStorage";
import { createBrowserSettings, type SettingsStorage } from "./settings";

export type { Settings, SettingsStorage } from "./settings";
export type { SaveSlotInfo, SaveStorage } from "./SaveStorage";

/** Services the host platform provides to the game. */
export type Platform = {
  readonly saves: SaveStorage;
  readonly settings: SettingsStorage;
  /** False when saves are only kept in memory (lost on reload). */
  readonly persistentSaves: boolean;
  /** Hands a text file to the player (browser: download; desktop: save dialog). */
  readonly exportFile: (name: string, content: string) => void;
};

function downloadFile(name: string, content: string): void {
  const url = URL.createObjectURL(new Blob([content], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

/** Browser platform. A desktop/Steam build would provide its own createPlatform. */
export function createBrowserPlatform(): Platform {
  const settings = createBrowserSettings();
  if (typeof indexedDB !== "undefined") {
    return { saves: createIndexedDbSaveStorage(), settings, persistentSaves: true, exportFile: downloadFile };
  }
  return { saves: createMemorySaveStorage(), settings, persistentSaves: false, exportFile: downloadFile };
}
