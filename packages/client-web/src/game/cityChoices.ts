import {
  availableWonders,
  canBuildUnit,
  cityProduction,
  getTechnology,
  isUnitForCivilization,
  missingResources,
  requiredTech,
  type City,
  type GameRules,
  type GameState,
} from "@empire/engine";
import { describeEffect } from "./effectText";
import { resourceName } from "./moveText";

/** Something a city could build, for the city panel and the right-click menu. */
export type CityChoice = {
  /** Unit type or wonder id, as used by setProduction. */
  readonly id: string;
  readonly name: string;
  readonly isWonder: boolean;
  /** Values or effects in a few words. */
  readonly detail: string;
  /** Turns when chosen now, counting the points already collected; null without production. */
  readonly turns: number | null;
  /** Why it cannot be built now ("needs Horsemanship"), or null when it can. */
  readonly lack: string | null;
  /** Technology that is missing, if research would help. */
  readonly techId?: string;
};

/** Everything the city's owner could ever build there, in the order of the rules; other civilizations' units left out. */
export function cityChoices(state: GameState, rules: GameRules, city: City): CityChoice[] {
  const perTurn = cityProduction(state, rules, city).total;
  const turnsFor = (cost: number) => (perTurn > 0 ? Math.max(1, Math.ceil(Math.max(0, cost - city.progress) / perTurn)) : null);
  const units = rules.units.unitTypes
    .filter((t) => isUnitForCivilization(state, city.ownerId, t.uniqueTo))
    .map((type): CityChoice => {
      const tech = canBuildUnit(state, rules, city.ownerId, type.id) ? null : requiredTech(rules, type.id);
      const missing = missingResources(state, rules, city.ownerId, type.id).map(resourceName);
      const attack = type.rangedAttack ? `${type.rangedAttack} at range ${type.range}` : `${type.attack}`;
      return {
        id: type.id,
        name: type.name,
        isWonder: false,
        detail: type.foundsCity ? "founds a city" : `Attack ${attack} · Defense ${type.defense} · Moves ${type.movementPoints}`,
        turns: turnsFor(type.productionCost),
        lack: tech ? `needs ${tech.name}` : missing.length > 0 ? `needs ${missing.join(", ")}` : null,
        ...(tech ? { techId: tech.id } : {}),
      };
    });
  const open = new Set(availableWonders(state, rules, city.ownerId).map((w) => w.id));
  const wonders = rules.wonders.wonders
    .filter((w) => !state.wonders[w.id])
    .map((w): CityChoice => {
      const locked = !open.has(w.id);
      return {
        id: w.id,
        name: w.name,
        isWonder: true,
        detail: w.effects.map(describeEffect).join(", "),
        turns: turnsFor(w.cost),
        lack: locked ? `needs ${getTechnology(rules, w.requires ?? "")?.name ?? "a technology"}` : null,
        ...(locked && w.requires ? { techId: w.requires } : {}),
      };
    });
  return [...units, ...wonders];
}

export function turnsText(turns: number | null): string {
  return turns === null ? "–" : `${turns} ${turns === 1 ? "turn" : "turns"}`;
}
