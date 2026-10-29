import type { GameRules, GameState } from "./state";

/**
 * Modifiers from technologies (and later governments, wonders and
 * civilizations), all as plain data: { kind, amount }. Every rule that uses
 * one asks effectParts, so the UI can name where each bonus comes from.
 */

export type EffectKind =
  | "railCapacity"
  | "supplyRange"
  | "cityIncome"
  | "cityProduction"
  | "cityResearch"
  | "stability"
  | "adminStep"
  | "sight"
  | "healing";

export type Effect = { readonly kind: string; readonly amount: number };

export type EffectSource = "technology";

export type EffectPart = { readonly source: EffectSource; readonly name: string; readonly amount: number };

/** Every bonus of `kind` a player has, with its source. */
export function effectParts(state: GameState, rules: GameRules, playerId: string, kind: EffectKind): EffectPart[] {
  const parts: EffectPart[] = [];
  const known = state.research[playerId]?.known ?? [];
  for (const tech of rules.technologies.technologies) {
    if (!known.includes(tech.id)) continue;
    for (const effect of tech.effects ?? []) {
      if (effect.kind === kind) parts.push({ source: "technology", name: tech.name, amount: effect.amount });
    }
  }
  return parts;
}

export function effectTotal(state: GameState, rules: GameRules, playerId: string, kind: EffectKind): number {
  return effectParts(state, rules, playerId, kind).reduce((sum, p) => sum + p.amount, 0);
}
