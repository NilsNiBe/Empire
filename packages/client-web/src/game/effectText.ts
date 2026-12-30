import { getUnitType, isUnitForCivilization, type Building, type Effect, type GameRules, type GameState, type Technology } from "@empire/engine";

const signed = (n: number) => (n >= 0 ? `+${n}` : `${n}`);

const EFFECT_TEXT: Readonly<Record<string, (amount: number) => string>> = {
  railCapacity: (n) => `${signed(n)} rail capacity`,
  supplyRange: (n) => `${signed(n)} supply range`,
  cityIncome: (n) => `${signed(n)} gold per city`,
  cityProduction: (n) => `${signed(n)} production per city`,
  cityFood: (n) => `${signed(n)} food per city`,
  cityResearch: (n) => `${signed(n)} research per city`,
  stability: (n) => `${signed(n)} stability in every city`,
  embark: () => "land units can cross the sea",
  adminStep: (n) => `${signed(n)} hexes administration range`,
  sight: (n) => `${signed(n)} sight for all units`,
  healing: (n) => `${signed(n)} HP healing per round`,
};

export function describeEffect(effect: Effect): string {
  return EFFECT_TEXT[effect.kind]?.(effect.amount) ?? `${effect.kind} ${effect.amount}`;
}

const BUILDING_EFFECT_TEXT: Readonly<Record<string, (amount: number) => string>> = {
  food: (n) => `${signed(n)} food`,
  production: (n) => `${signed(n)} production`,
  income: (n) => `${signed(n)} gold`,
  research: (n) => `${signed(n)} research`,
  culture: (n) => `${signed(n)} culture`,
  stability: (n) => `${signed(n)} stability`,
  defense: (n) => `${signed(n)}% defense here`,
  experience: (n) => `new units start with ${n} experience`,
};

/** What a building does for its city, with its upkeep. */
export function describeBuilding(building: Building): string {
  const effects = building.effects.map(
    (e) => (BUILDING_EFFECT_TEXT[e.kind]?.(e.amount) ?? `${e.kind} ${e.amount}`) + (e.perCitizens ? ` per ${e.perCitizens} citizens` : ""),
  );
  const users: Readonly<Record<string, string>> = { harbor: "base for ships", airfield: "base for aircraft" };
  if (users[building.id]) effects.unshift(users[building.id]!);
  return [...effects, ...(building.upkeep > 0 ? [`costs ${building.upkeep} gold per turn`] : [])].join(", ");
}

/** What a technology gives the player to move: units their civilization can build, effects, and what it leads to. */
export function describeTechnology(state: GameState, rules: GameRules, tech: Technology): string {
  const parts = [
    ...tech.unlocks
      .map((id) => getUnitType(rules.units, id))
      .filter((type) => isUnitForCivilization(state, state.currentPlayerId, type.uniqueTo))
      .map((type) => `unlocks ${type.name}`),
    ...rules.buildings.buildings.filter((b) => b.requires === tech.id).map((b) => `allows ${b.name} (${describeBuilding(b)})`),
    ...rules.wonders.wonders.filter((w) => w.requires === tech.id).map((w) => `allows the wonder ${w.name}`),
    ...rules.governments.governments.filter((g) => g.requires === tech.id).map((g) => `allows the government ${g.name}`),
    ...(tech.id === rules.economy.railTechnology ? ["allows railways between your cities"] : []),
    ...(tech.effects ?? []).map(describeEffect),
  ];
  const next = rules.technologies.technologies.filter((t) => t.requires.includes(tech.id)).map((t) => t.name);
  if (next.length > 0) parts.push(`leads to ${next.join(" and ")}`);
  return parts.join(", ");
}
