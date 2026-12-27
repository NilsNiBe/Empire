import { DE } from "./de";
import { createTranslator, type Language } from "./translate";

export type { Language } from "./translate";

export const LANGUAGES: readonly { readonly id: Language; readonly name: string }[] = [
  { id: "en", name: "English" },
  { id: "de", name: "Deutsch" },
];

const german = createTranslator(DE);
let current: Language = "en";

export function setLanguage(language: Language): void {
  current = language;
  if (typeof document !== "undefined") document.documentElement.lang = language;
}

/** Text in the language of the interface. */
export function localize(text: string): string {
  return current === "de" ? german(text) : text;
}
