import { getBuilding, getHistoricalEvent, getResource, getTechnology, getUnitType, getWonder, hexDistance, type CityCapturedEvent, type GameEvent, type GameRules, type GameState, type Hex } from "@empire/engine";
import { ageName } from "./ages";
import { describeCombat } from "./combatText";

/**
 * Events a human may see. Production and research of AI players stay hidden,
 * like the other side's plans in hotseat games. `after` is the state after the action,
 * `known` the same as the viewer sees it: what happens on unexplored land stays unknown.
 */
export function visibleEvents(events: readonly GameEvent[], before: GameState, after: GameState, known: GameState = after): GameEvent[] {
  const isAi = (playerId: string | undefined) => after.players.find((p) => p.id === playerId)?.controller === "ai";
  return events.filter((e) => {
    if (e.type === "unitProduced" || e.type === "buildingBuilt" || e.type === "productionBlocked" || e.type === "wonderLost" || e.type === "cityGrew") {
      return !isAi(after.cities[e.cityId]?.ownerId);
    }
    if (e.type === "moveInterrupted" || e.type === "marchHalted") return !isAi(before.units[e.unitId]?.ownerId);
    if (e.type === "cityFounded" || e.type === "cityRevolted" || e.type === "separationWarning") return known.cities[e.cityId] !== undefined;
    if (e.type === "unitPromoted") return !isAi(e.ownerId);
    if (e.type === "unitUpgraded") return !isAi(e.ownerId);
    if (e.type === "techResearched" || e.type === "budget") return !isAi(e.playerId);
    if (e.type === "railBuilt" || e.type === "projectStalled" || e.type === "projectCompleted" || e.type === "projectCancelled") {
      return !isAi(before.projects[e.projectId]?.ownerId);
    }
    return true;
  });
}

/** One-line summary of any game event; `before` is the state the action was made in. */
export function describeEvent(event: GameEvent, before: GameState, rules: GameRules): string {
  switch (event.type) {
    case "combat":
      return describeCombat(event, before, rules);
    case "moveInterrupted": {
      const unit = before.units[event.unitId];
      return `${unit ? getUnitType(rules.units, unit.typeId).name : "A unit"} ran into hidden enemy units and stopped.`;
    }
    case "marchHalted": {
      const unit = before.units[event.unitId];
      return `${unit ? getUnitType(rules.units, unit.typeId).name : "A unit"} did not get as far as planned: the unexplored land was harder to cross.`;
    }
    case "unitPromoted":
      return `${getUnitType(rules.units, event.unitTypeId).name} promoted to ${event.experience}.`;
    case "cityCaptured":
      return describeCapture(event, before);
    case "cityFounded":
      return `${playerName(before, event.ownerId)} founded ${event.name}.`;
    case "unitProduced":
      return `${cityName(before, event.cityId)} built ${getUnitType(rules.units, event.unitTypeId).name}.`;
    case "productionBlocked": {
      const unit = getUnitType(rules.units, event.unitTypeId).name;
      if (event.cause === "population") return `${cityName(before, event.cityId)} finished ${unit}, but they wait until it has ${event.needed} citizens.`;
      return event.cause === "no-space"
        ? `${cityName(before, event.cityId)} finished ${unit} but has no room (needs ${event.needed}, ${event.free} free).`
        : `${cityName(before, event.cityId)} finished ${unit} but lacks ${event.missing.map((id) => getResource(rules, id)?.name ?? id).join(", ")}.`;
    }
    case "buildingBuilt":
      return `${cityName(before, event.cityId)} completed ${getBuilding(rules, event.buildingId)?.name ?? event.buildingId}. Choose what it builds next.`;
    case "cityGrew":
      return `${cityName(before, event.cityId)} grew to size ${event.population}.`;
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
    case "railBuilt":
      return `Track laid: ${event.segments} ${event.segments === 1 ? "segment" : "segments"} for ${event.gold} gold.`;
    case "railSabotaged":
      return `${playerName(before, event.playerId)} destroyed track${near(before, event.hex)}.`;
    case "railRepaired":
      return `${playerName(before, event.playerId)} repaired track${near(before, event.hex)}.`;
    case "projectStalled":
      return event.cause === "no-gold" ? "A railway project waits for gold." : "A railway project is blocked by enemy units.";
    case "projectCompleted":
      return "A railway project is complete.";
    case "projectCancelled":
      return "A railway project was dropped: one of its ends is lost.";
    case "separationWarning":
      return `${cityName(before, event.cityId)} threatens to secede (crisis ${event.crisisTurns} of ${event.of}); a garrison would prevent it.`;
    case "cityRevolted":
      return `${cityName(before, event.cityId)} seceded from ${playerName(before, event.fromPlayerId)} to ${playerName(before, event.toPlayerId)}.`;
    case "wonderBuilt":
      return `${cityName(before, event.cityId)} completed the wonder ${getWonder(rules, event.wonderId)?.name ?? event.wonderId}.`;
    case "wonderLost":
      return `${cityName(before, event.cityId)} stops building ${getWonder(rules, event.wonderId)?.name ?? event.wonderId}: it was completed elsewhere.`;
    case "historicalEvent": {
      const historical = getHistoricalEvent(rules, event.eventId);
      return `Historical event: ${historical?.name ?? event.eventId}. ${historical?.description ?? ""} (until turn ${event.untilTurn})`;
    }
    case "techResearched":
      return `${playerName(before, event.playerId)} researched ${getTechnology(rules, event.techId)?.name ?? event.techId}.`;
    case "epochReached":
      return `${playerName(before, event.playerId)} enters a new age: ${ageName(rules, event.epoch)}.`;
    case "unitUpgraded":
      return `${getUnitType(rules.units, event.fromTypeId).name} became ${getUnitType(rules.units, event.toTypeId).name} for ${event.gold} gold.`;
    case "cargoLost":
      return `${event.unitTypeIds.map((id) => getUnitType(rules.units, id).name).join(", ")} of ${playerName(before, event.ownerId)} went down with their ship.`;
    case "capitalMoved":
      return `${playerName(before, event.playerId)} governs from ${cityName(before, event.cityId)} now, the new capital.`;
    case "playerDefeated":
      return `${playerName(before, event.playerId)} has no city left and is defeated.`;
    case "gameWon":
      return `${playerName(before, event.winnerId)} wins the game by ${event.condition}!`;
    case "treatyProposed":
      return `${playerName(before, event.fromPlayerId)} offers ${playerName(before, event.toPlayerId)} ${event.treaty === "peace" ? "peace" : "a research partnership"}.`;
    case "treatyAnswered":
      return `${playerName(before, event.toPlayerId)} ${event.accepted ? "accepts" : "declines"} ${event.treaty === "peace" ? "peace" : "the research partnership"}.`;
    case "warDeclared":
      return `${playerName(before, event.byPlayerId)} declares war on ${playerName(before, event.onPlayerId)}!`;
  }
}

function playerName(state: GameState, playerId: string): string {
  return state.players.find((p) => p.id === playerId)?.name ?? playerId;
}

function cityName(state: GameState, cityId: string): string {
  return state.cities[cityId]?.name ?? cityId;
}

/** " near Westford": the closest city, as an orientation on the map. */
function near(state: GameState, hex: Hex): string {
  const [closest] = Object.values(state.cities).sort((a, b) => hexDistance(a.hex, hex) - hexDistance(b.hex, hex));
  return closest ? ` near ${closest.name}` : "";
}

function describeCapture(event: CityCapturedEvent, before: GameState): string {
  const name = cityName(before, event.cityId);
  const what = event.capital ? `${name}, the capital of ${playerName(before, event.previousOwnerId)}` : name;
  return `${playerName(before, event.newOwnerId)} captured ${what}.`;
}
