/**
 * Translation at display time. The code and the engine speak English; whatever
 * text ends up in an HTML element is looked up here on its way there (see
 * jsx-runtime.ts). Dictionary keys may contain {0}, {1}, ... for the parts that
 * vary; those parts are translated as well. {0#} stands for a number only.
 */

export type Language = "en" | "de";

export type Dictionary = ReadonlyMap<string, string>;

/** Reads "English|German" lines; empty lines and lines starting with # only give structure. */
export function parseDictionary(lines: string): Dictionary {
  return new Map(
    lines
      .split("\n")
      .filter((l) => l.trim() !== "" && !l.startsWith("#"))
      .map((l) => {
        const at = l.indexOf("|");
        if (at < 0) throw new Error(`Not a translation: ${l}`);
        return [l.slice(0, at).trim(), l.slice(at + 1).trim()] as const;
      }),
  );
}

type Pattern = { readonly regex: RegExp; readonly order: readonly number[]; readonly target: string; readonly weak: boolean };

const PART = /\{(\d+)(#?)\}/g;
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const literalLength = (key: string) => key.replace(PART, "").length;
/** Patterns with no more fixed text than this say little about what they match. */
const WEAK_LENGTH = 5;
/** Texts without a pattern of their own are translated piece by piece. */
const SEPARATORS = /(, | \+ | · |; |: | \(|\)|\. | – )/;

function toRegex(key: string): RegExp {
  const literals = key.split(/\{\d+#?\}/).map(escape);
  const parts = [...key.matchAll(PART)].map((m) => (m[2] ? "([+−-]?\\d+)" : "(.*?)"));
  return new RegExp(`^${literals.map((l, i) => l + (parts[i] ?? "")).join("")}$`, "s");
}

export function createTranslator(dictionary: Dictionary): (text: string) => string {
  const patterns: Pattern[] = [...dictionary]
    .filter(([key]) => /\{\d+#?\}/.test(key))
    // The pattern with the most fixed text is the most specific one.
    .sort(([a], [b]) => literalLength(b) - literalLength(a))
    .map(([key, target]) => ({ regex: toRegex(key), order: [...key.matchAll(PART)].map((m) => Number(m[1])), target, weak: literalLength(key) <= WEAK_LENGTH }));
  const cache = new Map<string, string>();

  const translate = (text: string): string => {
    if (!/\p{L}{2}|^\p{L}$/u.test(text)) return text;
    const cached = cache.get(text);
    if (cached !== undefined) return cached;
    const core = text.trim();
    const start = text.indexOf(core);
    const result = text.slice(0, start) + lookUp(core) + text.slice(start + core.length);
    cache.set(text, result);
    return result;
  };

  const lookUp = (text: string): string => {
    const exact = dictionary.get(text);
    if (exact !== undefined) return exact;
    for (const { regex, order, target, weak } of patterns) {
      // "{0} and {1}" fits almost everything: take lists apart before trying such patterns.
      if (weak && text.includes("; ")) return text.split("; ").map(translate).join("; ");
      const match = regex.exec(text);
      if (!match) continue;
      const parts = new Map(order.map((n, i) => [n, translate(match[i + 1]!)]));
      return target.replace(PART, (_, n: string) => parts.get(Number(n)) ?? "");
    }
    // "Red Infantry": two names in a row, the first says whose it is.
    const [owner, ...rest] = text.split(" ");
    const owned = dictionary.get(rest.join(" "));
    if (owned !== undefined && dictionary.has(owner!)) return `${owned} (${dictionary.get(owner!)})`;
    const pieces = text.split(SEPARATORS);
    return pieces.length > 1 ? pieces.map((p, i) => (i % 2 === 0 ? translate(p) : p)).join("") : text;
  };
  return translate;
}
