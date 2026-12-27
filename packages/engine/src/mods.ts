import { validateBuildingRules } from "./buildings";
import type { GameRules } from "./state";
import { validateTechnologyRules } from "./technology";
import { validateUnitRules } from "./units";

/**
 * Mods (design doc 13, phase 5): plain JSON that changes rule data. For every
 * rules section, lists of objects with an id are merged by id (a mod entry
 * replaces the base entry with the same id or is added), other values are
 * replaced. Mods are applied in order, so later mods win.
 */

export type Mod = {
  readonly id: string;
  readonly name: string;
  readonly description?: string;
  /** Partial rules, keyed like GameRules. */
  readonly rules: Readonly<Record<string, unknown>>;
};

export type ModProblem = { readonly modId: string; readonly problem: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasId(value: unknown): value is { id: string } {
  return isRecord(value) && typeof value.id === "string";
}

/** Merges one value of a mod into the base value (see module comment). */
function merge(base: unknown, change: unknown): unknown {
  if (Array.isArray(base) && Array.isArray(change) && change.every(hasId) && base.every(hasId)) {
    const result = [...base];
    for (const entry of change) {
      const index = result.findIndex((b) => (b as { id: string }).id === entry.id);
      if (index >= 0) result[index] = entry;
      else result.push(entry);
    }
    return result;
  }
  if (isRecord(base) && isRecord(change)) {
    const result: Record<string, unknown> = { ...base };
    for (const [key, value] of Object.entries(change)) result[key] = key in base ? merge(base[key], value) : value;
    return result;
  }
  return change;
}

/** Problems with the shape of a mod file; empty when it can be applied. */
export function checkMod(raw: unknown, base: GameRules): string[] {
  if (!isRecord(raw)) return ["A mod must be a JSON object."];
  const problems: string[] = [];
  if (typeof raw.id !== "string" || raw.id === "") problems.push('A mod needs an "id".');
  if (typeof raw.name !== "string" || raw.name === "") problems.push('A mod needs a "name".');
  if (!isRecord(raw.rules)) problems.push('A mod needs a "rules" object.');
  else {
    for (const key of Object.keys(raw.rules)) {
      if (!(key in base)) problems.push(`Unknown rules section "${key}".`);
    }
  }
  return problems;
}

/** Base rules with every mod applied in order, plus consistency problems of the result. */
export function applyMods(base: GameRules, mods: readonly Mod[]): { rules: GameRules; problems: ModProblem[] } {
  let rules = base;
  const problems: ModProblem[] = [];
  for (const mod of mods) {
    rules = merge(rules, mod.rules) as GameRules;
    for (const problem of [...validateUnitRules(rules.units), ...validateTechnologyRules(rules), ...validateBuildingRules(rules)]) {
      problems.push({ modId: mod.id, problem });
    }
  }
  return { rules, problems };
}
