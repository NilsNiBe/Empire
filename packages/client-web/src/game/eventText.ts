import type { CityCapturedEvent, GameEvent, GameRules, GameState } from "@empire/engine";
import { describeCombat } from "./combatText";

/** One-line summary of any game event; `before` is the state the action was made in. */
export function describeEvent(event: GameEvent, before: GameState, rules: GameRules): string {
  switch (event.type) {
    case "combat":
      return describeCombat(event, before, rules);
    case "cityCaptured":
      return describeCapture(event, before);
  }
}

function describeCapture(event: CityCapturedEvent, before: GameState): string {
  const playerName = (id: string) => before.players.find((p) => p.id === id)?.name ?? id;
  const city = before.cities[event.cityId];
  const cityName = city?.name ?? event.cityId;
  const what = city?.capital ? `${cityName}, the capital of ${playerName(event.previousOwnerId)}` : cityName;
  return `${playerName(event.newOwnerId)} captured ${what}.`;
}
