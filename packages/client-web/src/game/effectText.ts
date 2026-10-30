import { getUnitType, type Effect, type GameRules, type Technology } from "@empire/engine";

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

/** What a technology gives: unlocked units and permanent effects. */
export function describeTechnology(rules: GameRules, tech: Technology): string {
  const parts = [
    ...tech.unlocks.map((id) => `unlocks ${getUnitType(rules.units, id).name}`),
    ...(tech.effects ?? []).map(describeEffect),
  ];
  return parts.join(", ");
}
