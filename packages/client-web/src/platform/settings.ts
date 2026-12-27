import type { Language } from "../i18n";

/** Player preferences, kept on this device. */
export type Settings = {
  readonly language: Language;
  readonly sound: boolean;
  readonly animations: boolean;
  /** Ask before ending the turn while units have not moved. */
  readonly warnUnits: boolean;
  /** The first-steps panel was finished or closed. */
  readonly introDone: boolean;
};

export type SettingsStorage = {
  readonly load: () => Settings;
  readonly save: (settings: Settings) => void;
};

const KEY = "empire-settings";

/** Browser: localStorage; when it is blocked, settings last until the page is closed. */
export function createBrowserSettings(): SettingsStorage {
  const calm = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const german = typeof navigator !== "undefined" && navigator.language.toLowerCase().startsWith("de");
  const defaults: Settings = { language: german ? "de" : "en", sound: true, animations: !calm, warnUnits: true, introDone: false };
  return {
    load: () => {
      try {
        const stored: unknown = JSON.parse(localStorage.getItem(KEY) ?? "{}");
        return { ...defaults, ...(typeof stored === "object" && stored !== null ? stored : {}) };
      } catch {
        return defaults;
      }
    },
    save: (settings) => {
      try {
        localStorage.setItem(KEY, JSON.stringify(settings));
      } catch {
        // Nothing to do: the settings simply are not remembered.
      }
    },
  };
}
