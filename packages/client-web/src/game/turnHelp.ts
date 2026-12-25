import {
  availableTechs,
  getUnitType,
  isAiPlayer,
  researchOf,
  type City,
  type GameRules,
  type GameState,
  type Unit,
} from "@empire/engine";

/** Helpers that point the player to what still needs a decision this turn. */

export type OpenDecision = { readonly kind: "research" } | { readonly kind: "city"; readonly city: City };

/** Decisions the current player has left open: no research chosen, cities that build nothing. */
export function openDecisions(state: GameState, rules: GameRules): OpenDecision[] {
  if (state.winnerId !== null) return [];
  const me = state.currentPlayerId;
  const decisions: OpenDecision[] = [];
  if (researchOf(state, me).current === null && availableTechs(state, rules, me).length > 0) decisions.push({ kind: "research" });
  for (const city of Object.values(state.cities)) {
    if (city.ownerId === me && city.producing === null) decisions.push({ kind: "city", city });
  }
  return decisions;
}

/** Units that wait for orders: movement left and not told to hold their position. */
export function readyUnits(state: GameState): Unit[] {
  return Object.values(state.units)
    .filter((u) => u.ownerId === state.currentPlayerId && u.movesLeft > 0 && !u.holding)
    .sort((a, b) => Number(a.id.slice(1)) - Number(b.id.slice(1)));
}

/** The next unit waiting for orders after `currentId`, going round; null when there is none. */
export function nextReadyUnit(state: GameState, currentId: string | null): Unit | null {
  const ready = readyUnits(state);
  const current = currentId === null ? -Infinity : Number(currentId.slice(1));
  return ready.find((u) => Number(u.id.slice(1)) > current) ?? ready[0] ?? null;
}

export type FirstStep = "research" | "production" | "move" | "found" | "endTurn";

/** Steps of the introduction the state shows as done. */
export function firstStepsDone(state: GameState, rules: GameRules, playerId: string): FirstStep[] {
  const done: FirstStep[] = [];
  const units = Object.values(state.units).filter((u) => u.ownerId === playerId);
  const cities = Object.values(state.cities).filter((c) => c.ownerId === playerId);
  if (researchOf(state, playerId).current !== null) done.push("research");
  if (cities.length > 0 && cities.every((c) => c.producing !== null)) done.push("production");
  const myTurn = state.currentPlayerId === playerId && !isAiPlayer(state, playerId);
  if (myTurn && units.some((u) => u.movesLeft < getUnitType(rules.units, u.typeId).movementPoints)) done.push("move");
  if (!units.some((u) => getUnitType(rules.units, u.typeId).foundsCity)) done.push("found");
  if (state.turn > 1) done.push("endTurn");
  return done;
}
