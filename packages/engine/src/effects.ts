import { civilizationOf, governmentOf, wondersOf } from "./civics";
import { getDifficulty } from "./difficulty";
import { partnershipCount } from "./diplomacy";
import { activeEvents, currentSeason } from "./world";
import { isAiPlayer, type GameRules, type GameState } from "./state";

/**
 * Modifiers from technologies, governments, wonders and civilizations, all as
 * plain data: { kind, amount }. Every rule that uses one asks effectParts, so
 * the UI can name where each bonus comes from.
 */

export type EffectKind =
  | "railCapacity"
  | "supplyRange"
  | "cityIncome"
  | "cityProduction"
  | "cityResearch"
  | "cityFood"
  | "stability"
  | "embark"
  | "adminStep"
  | "sight"
  | "healing";

export type Effect = { readonly kind: string; readonly amount: number };

export type EffectSource = "technology" | "government" | "wonder" | "civilization" | "treaty" | "season" | "event" | "difficulty";

export type EffectPart = { readonly source: EffectSource; readonly name: string; readonly amount: number };

/** Every bonus of `kind` a player has, with its source. */
export function effectParts(state: GameState, rules: GameRules, playerId: string, kind: EffectKind): EffectPart[] {
  const known = state.research[playerId]?.known ?? [];
  const holders: { source: EffectSource; name: string; effects: readonly Effect[] }[] = [
    ...rules.technologies.technologies
      .filter((t) => known.includes(t.id))
      .map((t) => ({ source: "technology" as const, name: t.name, effects: t.effects ?? [] })),
    { source: "government", ...governmentOf(state, rules, playerId) },
    ...wondersOf(state, rules, playerId).map((w) => ({ source: "wonder" as const, name: w.name, effects: w.effects })),
  ];
  const civilization = civilizationOf(state, rules, playerId);
  if (civilization) holders.push({ source: "civilization", name: civilization.name, effects: civilization.effects });
  const season = currentSeason(state, rules);
  holders.push({ source: "season", name: season.name, effects: season.effects });
  for (const event of activeEvents(state, rules)) holders.push({ source: "event", name: event.name, effects: event.effects });
  if (isAiPlayer(state, playerId)) {
    const level = getDifficulty(rules, state.difficulty);
    if (level) holders.push({ source: "difficulty", name: `Difficulty: ${level.name}`, effects: level.aiEffects });
  }
  for (let i = 0; i < partnershipCount(state, playerId); i++) {
    holders.push({ source: "treaty", name: "Research partnership", effects: rules.diplomacy.partnershipEffects });
  }
  return holders.flatMap((h) =>
    h.effects.filter((e) => e.kind === kind).map((e) => ({ source: h.source, name: h.name, amount: e.amount })),
  );
}

export function effectTotal(state: GameState, rules: GameRules, playerId: string, kind: EffectKind): number {
  return effectParts(state, rules, playerId, kind).reduce((sum, p) => sum + p.amount, 0);
}
