import { getUnitType, type CityCapturedEvent, type GameEvent, type GameRules, type GameState } from "@empire/engine";
import { describeCombat } from "./combatText";

/** One-line summary of any game event; `before` is the state the action was made in. */
export function describeEvent(event: GameEvent, before: GameState, rules: GameRules): string {
  switch (event.type) {
    case "combat":
      return describeCombat(event, before, rules);
    case "cityCaptured":
      return describeCapture(event, before);
    case "cityFounded":
      return `${playerName(before, event.ownerId)} founded ${event.name}.`;
    case "unitProduced":
      return `${cityName(before, event.cityId)} built ${getUnitType(rules.units, event.unitTypeId).name}.`;
    case "productionBlocked":
      return `${cityName(before, event.cityId)} finished ${getUnitType(rules.units, event.unitTypeId).name} but has no room (needs ${event.needed}, ${event.free} free).`;
  }
}

function playerName(state: GameState, playerId: string): string {
  return state.players.find((p) => p.id === playerId)?.name ?? playerId;
}

function cityName(state: GameState, cityId: string): string {
  return state.cities[cityId]?.name ?? cityId;
}

function describeCapture(event: CityCapturedEvent, before: GameState): string {
  const city = before.cities[event.cityId];
  const name = city?.name ?? event.cityId;
  const what = city?.capital ? `${name}, the capital of ${playerName(before, event.previousOwnerId)}` : name;
  return `${playerName(before, event.newOwnerId)} captured ${what}.`;
}
