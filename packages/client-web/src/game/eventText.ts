import { getTechnology, getUnitType, type CityCapturedEvent, type GameEvent, type GameRules, type GameState } from "@empire/engine";
import { describeCombat } from "./combatText";

/**
 * Events a human may see. Production and research of AI players stay hidden,
 * like the other side's plans in hotseat games. `after` is the state after the action.
 */
export function visibleEvents(events: readonly GameEvent[], after: GameState): GameEvent[] {
  const isAi = (playerId: string | undefined) => after.players.find((p) => p.id === playerId)?.controller === "ai";
  return events.filter((e) => {
    if (e.type === "unitProduced" || e.type === "productionBlocked") return !isAi(after.cities[e.cityId]?.ownerId);
    if (e.type === "techResearched" || e.type === "budget") return !isAi(e.playerId);
    return true;
  });
}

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
    case "fortificationChanged": {
      const unit = before.units[event.unitId];
      const built = unit !== undefined && getUnitType(rules.units, unit.typeId).canFortify === true;
      return built
        ? `Pioneers raised the fortification to level ${event.level}.`
        : `Artillery shelled a fortification down to level ${event.level}.`;
    }
    case "depotBuilt":
      return `${playerName(before, event.ownerId)} built a supply depot.`;
    case "depotDestroyed":
      return `A supply depot of ${playerName(before, event.ownerId)} was destroyed.`;
    case "budget":
      return `Treasury of ${playerName(before, event.playerId)}: ${event.gold} gold (${event.net >= 0 ? "+" : ""}${event.net}).`;
    case "techResearched":
      return `${playerName(before, event.playerId)} researched ${getTechnology(rules, event.techId)?.name ?? event.techId}.`;
    case "playerDefeated":
      return event.cause === "capital-lost"
        ? `${playerName(before, event.playerId)} lost the capital and is defeated.`
        : `${playerName(before, event.playerId)} has no cities or units left and is defeated.`;
    case "gameWon":
      return `${playerName(before, event.winnerId)} wins the game!`;
  }
}

function playerName(state: GameState, playerId: string): string {
  return state.players.find((p) => p.id === playerId)?.name ?? playerId;
}

function cityName(state: GameState, cityId: string): string {
  return state.cities[cityId]?.name ?? cityId;
}

function describeCapture(event: CityCapturedEvent, before: GameState): string {
  const name = cityName(before, event.cityId);
  const what = event.capital ? `${name}, the capital of ${playerName(before, event.previousOwnerId)}` : name;
  return `${playerName(before, event.newOwnerId)} captured ${what}.`;
}
