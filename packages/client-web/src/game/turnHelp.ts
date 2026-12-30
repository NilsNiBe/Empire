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

/** Units the player told to do nothing, valid for a single turn. */
export type SkippedUnits = { readonly turn: string; readonly ids: ReadonlySet<string> };

export const NONE_SKIPPED: SkippedUnits = { turn: "", ids: new Set() };

const turnKey = (state: GameState) => `${state.turn}|${state.currentPlayerId}`;

/** Adds units to the ones skipped this turn; those of earlier turns are forgotten. */
export function skipUnits(state: GameState, skipped: SkippedUnits, unitIds: readonly string[]): SkippedUnits {
  const turn = turnKey(state);
  return { turn, ids: new Set([...(skipped.turn === turn ? skipped.ids : []), ...unitIds]) };
}

/** Units that wait for orders: movement left, not told to hold their position, not travelling aboard a ship and not skipped this turn. */
export function readyUnits(state: GameState, skipped: SkippedUnits = NONE_SKIPPED): Unit[] {
  const ignored = skipped.turn === turnKey(state) ? skipped.ids : NONE_SKIPPED.ids;
  return Object.values(state.units)
    .filter((u) => u.ownerId === state.currentPlayerId && u.movesLeft > 0 && !u.holding && !u.guard && !u.aboard && !ignored.has(u.id))
    .sort((a, b) => Number(a.id.slice(1)) - Number(b.id.slice(1)));
}

/** Units that have done nothing at all this turn, so they may have been forgotten. */
export function untouchedUnits(state: GameState, rules: GameRules, skipped: SkippedUnits = NONE_SKIPPED): Unit[] {
  return readyUnits(state, skipped).filter((u) => u.movesLeft >= getUnitType(rules.units, u.typeId).movementPoints);
}

/** The next unit waiting for orders after `currentId`, going round; untouched units come before partly moved ones. */
export function nextReadyUnit(state: GameState, rules: GameRules, currentId: string | null, skipped: SkippedUnits = NONE_SKIPPED): Unit | null {
  const untouched = untouchedUnits(state, rules, skipped).filter((u) => u.id !== currentId);
  const ready = untouched.length > 0 ? untouched : readyUnits(state, skipped);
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
