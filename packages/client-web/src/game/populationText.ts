import { neededPopulation, populationCost, workedFields, type City, type CityFood, type GameRules, type GameState } from "@empire/engine";

/** When the next citizen arrives, or why none does. */
export function growthText(city: City, food: CityFood): string {
  if (food.stop === "full-size") return "full size";
  if (food.stop === "besieged") return "besieged, does not grow";
  if (food.stop === "no-food") return "no food to spare, does not grow";
  return `size ${city.population + 1} in ${food.turns} ${food.turns === 1 ? "turn" : "turns"}`;
}

/** For units that cost citizens in a city too small to give them: when it will be large enough. Null when it is. */
export function tooSmallText(rules: GameRules, city: City, food: CityFood, unitTypeId: string): string | null {
  const needed = neededPopulation(rules, unitTypeId);
  if (populationCost(rules, unitTypeId) === 0 || city.population >= needed) return null;
  if (food.turns === null) return `needs size ${needed}, but the city does not grow`;
  // Only the next citizen can be foretold.
  if (city.population + 1 < needed) return `needs size ${needed}`;
  return `needs size ${needed}, reached in ${food.turns} ${food.turns === 1 ? "turn" : "turns"}`;
}

/** The fields a city works, e.g. "2 Forest, 1 Plains". */
export function fieldsText(state: GameState, rules: GameRules, city: City): string {
  const counts = new Map<string, number>();
  for (const f of workedFields(state, rules, city)) counts.set(f.terrain.name, (counts.get(f.terrain.name) ?? 0) + 1);
  return [...counts].map(([name, n]) => `${n} ${name}`).join(", ");
}

/** What a citizen gets out of a terrain, e.g. "+1 production, +1 food". */
export function yieldText(terrain: { readonly productionYield: number; readonly foodYield?: number }): string {
  const parts = [
    terrain.productionYield > 0 && `+${terrain.productionYield} production`,
    (terrain.foodYield ?? 0) > 0 && `+${terrain.foodYield} food`,
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(", ") : "nothing";
}
