import { getUnitType, isUnitForCivilization, type Effect, type GameRules, type GameState, type Technology } from "@empire/engine";

const signed = (n: number) => (n >= 0 ? `+${n}` : `${n}`);

const EFFECT_TEXT: Readonly<Record<string, (amount: number) => string>> = {
  railCapacity: (n) => `${signed(n)} rail capacity`,
  supplyRange: (n) => `${signed(n)} supply range`,
  cityIncome: (n) => `${signed(n)} gold per city`,
  cityProduction: (n) => `${signed(n)} production per city`,
  cityResearch: (n) => `${signed(n)} research per city`,
  stability: (n) => `${signed(n)} stability in every city`,
  adminStep: (n) => `administration costs grow ${n} hexes later`,
  sight: (n) => `${signed(n)} sight for all units`,
  healing: (n) => `${signed(n)} HP healing per round`,
};

export function describeEffect(effect: Effect): string {
  return EFFECT_TEXT[effect.kind]?.(effect.amount) ?? `${effect.kind} ${effect.amount}`;
}

/** What a technology gives the player to move: units their civilization can build, effects, and what it leads to. */
export function describeTechnology(state: GameState, rules: GameRules, tech: Technology): string {
  const parts = [
    ...tech.unlocks
      .map((id) => getUnitType(rules.units, id))
      .filter((type) => isUnitForCivilization(state, state.currentPlayerId, type.uniqueTo))
      .map((type) => `unlocks ${type.name}`),
    ...(tech.effects ?? []).map(describeEffect),
  ];
  const next = rules.technologies.technologies.filter((t) => t.requires.includes(tech.id)).map((t) => t.name);
  if (next.length > 0) parts.push(`leads to ${next.join(" and ")}`);
  return parts.join(", ");
}
