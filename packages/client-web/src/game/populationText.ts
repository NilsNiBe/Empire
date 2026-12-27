import { workedFields, type City, type CityFood, type GameRules, type GameState } from "@empire/engine";

/** When the next citizen arrives, or why none does. */
export function growthText(food: CityFood): string {
  if (food.stop === "full-size") return "full size";
  if (food.stop === "besieged") return "besieged, does not grow";
  if (food.stop === "no-food") return "no food to spare, does not grow";
  return `grows in ${food.turns} ${food.turns === 1 ? "turn" : "turns"}`;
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
