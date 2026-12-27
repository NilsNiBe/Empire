import type { Effect } from "./effects";
import type { GameRules, GameState } from "./state";
import { knowsTech } from "./technology";

/**
 * Governments, wonders and civilizations (design doc 13, phase 4). All of
 * them only grant data-driven effects (effects.ts), so their influence shows
 * up as named parts wherever a rule is evaluated.
 */

export type Government = {
  readonly id: string;
  readonly name: string;
  /** Technology needed to adopt it. */
  readonly requires?: string;
  readonly effects: readonly Effect[];
};

export type GovernmentRules = {
  readonly startingGovernment: string;
  /** Gold per owned city to change the government. */
  readonly changeCostPerCity: number;
  readonly governments: readonly Government[];
};

export type Wonder = {
  readonly id: string;
  readonly name: string;
  /** Production points to build it in a city. */
  readonly cost: number;
  readonly requires?: string;
  readonly effects: readonly Effect[];
};

export type WonderRules = {
  /** Extra culture per turn of a city with a wonder. */
  readonly wonderCulturePerTurn: number;
  readonly wonders: readonly Wonder[];
};

export type Civilization = {
  readonly id: string;
  readonly name: string;
  readonly trait: string;
  /** Names of its first two cities. */
  readonly cityNames?: readonly string[];
  readonly effects: readonly Effect[];
};

export type CivilizationRules = { readonly civilizations: readonly Civilization[] };

export type GovernmentRejection =
  | { readonly ok: false; readonly reason: "unknown-government" | "already-adopted" }
  | { readonly ok: false; readonly reason: "tech-missing"; readonly techId: string }
  | { readonly ok: false; readonly reason: "not-enough-gold"; readonly cost: number; readonly gold: number };

export type CivicsEvent =
  | { readonly type: "wonderBuilt"; readonly wonderId: string; readonly cityId: string }
  | { readonly type: "wonderLost"; readonly wonderId: string; readonly cityId: string };

export function getGovernment(rules: GameRules, id: string): Government | undefined {
  return rules.governments.governments.find((g) => g.id === id);
}

export function governmentOf(state: GameState, rules: GameRules, playerId: string): Government {
  const id = state.governments[playerId] ?? rules.governments.startingGovernment;
  return getGovernment(rules, id) ?? rules.governments.governments[0]!;
}

export function governmentChangeCost(state: GameState, rules: GameRules, playerId: string): number {
  return Object.values(state.cities).filter((c) => c.ownerId === playerId).length * rules.governments.changeCostPerCity;
}

export function checkSetGovernment(state: GameState, rules: GameRules, governmentId: string): GovernmentRejection | null {
  const playerId = state.currentPlayerId;
  const government = getGovernment(rules, governmentId);
  if (!government) return { ok: false, reason: "unknown-government" };
  if (governmentOf(state, rules, playerId).id === governmentId) return { ok: false, reason: "already-adopted" };
  if (government.requires && !knowsTech(state, playerId, government.requires)) {
    return { ok: false, reason: "tech-missing", techId: government.requires };
  }
  const cost = governmentChangeCost(state, rules, playerId);
  const gold = state.treasury[playerId] ?? 0;
  if (cost > gold) return { ok: false, reason: "not-enough-gold", cost, gold };
  return null;
}

export function setGovernment(state: GameState, rules: GameRules, governmentId: string): GameState {
  const playerId = state.currentPlayerId;
  return {
    ...state,
    governments: { ...state.governments, [playerId]: governmentId },
    treasury: { ...state.treasury, [playerId]: (state.treasury[playerId] ?? 0) - governmentChangeCost(state, rules, playerId) },
  };
}

export function getWonder(rules: GameRules, id: string): Wonder | undefined {
  return rules.wonders.wonders.find((w) => w.id === id);
}

/** Wonders whose city a player holds. */
export function wondersOf(state: GameState, rules: GameRules, playerId: string): Wonder[] {
  return Object.entries(state.wonders)
    .filter(([, built]) => state.cities[built.cityId]?.ownerId === playerId)
    .map(([id]) => getWonder(rules, id))
    .filter((w): w is Wonder => w !== undefined);
}

/** Wonders a player may start now: not built anywhere and their technology known. */
export function availableWonders(state: GameState, rules: GameRules, playerId: string): Wonder[] {
  return rules.wonders.wonders.filter((w) => !state.wonders[w.id] && (!w.requires || knowsTech(state, playerId, w.requires)));
}

export function civilizationOf(state: GameState, rules: GameRules, playerId: string): Civilization | undefined {
  const id = state.players.find((p) => p.id === playerId)?.civilizationId;
  return id ? rules.civilizations.civilizations.find((c) => c.id === id) : undefined;
}

/** Unit types limited to one civilization may only be built by it. */
export function isUnitForCivilization(state: GameState, playerId: string, uniqueTo: string | undefined): boolean {
  return uniqueTo === undefined || state.players.find((p) => p.id === playerId)?.civilizationId === uniqueTo;
}
