import {
  availableBuildings,
  availableWonders,
  canBuildUnit,
  cityFood,
  domainOf,
  fitsPlace,
  getBuilding,
  getTechnology,
  isCoastal,
  isUnitForCivilization,
  missingResources,
  playerEpoch,
  requiredTech,
  successorOf,
  turnsToComplete,
  type City,
  type GameRules,
  type GameState,
  type ProductionKind,
} from "@empire/engine";
import { describeBuilding, describeEffect } from "./effectText";
import { resourceName } from "./moveText";
import { tooSmallText } from "./populationText";

/** Something a city could build, for the city panel and the right-click menu. */
export type CityChoice = {
  /** Unit type, building or wonder id, as used by setProduction. */
  readonly id: string;
  readonly name: string;
  readonly kind: ProductionKind;
  /** Values or effects in a few words. */
  readonly detail: string;
  /** Turns when chosen now, counting the points already collected; null without production. */
  readonly turns: number | null;
  /** Why it cannot be built now ("needs Horsemanship"), or null when it can. */
  readonly lack: string | null;
  /** Something to know before choosing it: settlers wait until the city has grown. */
  readonly note?: string;
  /** Technology that is missing, if research would help. */
  readonly techId?: string;
};

/**
 * What the city's owner can build there now, and what the technologies of this age and the next would add,
 * in the order of the rules; outdated units and other civilizations' units are left out.
 */
export function cityChoices(state: GameState, rules: GameRules, city: City): CityChoice[] {
  const turnsFor = (id: string) => turnsToComplete(state, rules, { ...city, producing: id });
  const food = cityFood(state, rules, city);
  const horizon = playerEpoch(state, rules, city.ownerId) + 1;
  const near = (techId: string | undefined) => (techId ? (getTechnology(rules, techId)?.epoch ?? 1) : 1) <= horizon;
  const units = rules.units.unitTypes
    .filter((t) => isUnitForCivilization(state, city.ownerId, t.uniqueTo) && (domainOf(t) !== "sea" || isCoastal(state, rules, city.hex)))
    .filter((t) => successorOf(state, rules, city.ownerId, t.id) === null && near(requiredTech(rules, t.id)?.id))
    .map((type): CityChoice => {
      const tech = canBuildUnit(state, rules, city.ownerId, type.id) ? null : requiredTech(rules, type.id);
      const missing = missingResources(state, rules, city.ownerId, type.id).map(resourceName);
      const base = type.needsBuilding && !city.buildings.includes(type.needsBuilding) ? getBuilding(rules, type.needsBuilding) : undefined;
      if (base) missing.unshift(base.name);
      const note = tooSmallText(rules, city, food, type.id);
      const attack = type.rangedAttack ? `${type.rangedAttack} at range ${type.range}` : `${type.attack}`;
      return {
        id: type.id,
        name: type.name,
        kind: "unit",
        detail: type.foundsCity ? `founds a city${type.populationCost ? `, costs ${type.populationCost} citizen` : ""}` : `Attack ${attack} · Defense ${type.defense} · Moves ${type.movementPoints}`,
        turns: turnsFor(type.id),
        lack: tech ? `needs ${tech.name}` : missing.length > 0 ? `needs ${missing.join(", ")}` : null,
        ...(note ? { note } : {}),
        ...(tech ? { techId: tech.id } : {}),
      };
    });
  const possible = new Set(availableBuildings(state, rules, city).map((b) => b.id));
  const buildings = rules.buildings.buildings
    .filter((b) => !city.buildings.includes(b.id) && fitsPlace(state, rules, city, b) && near(b.requires))
    .map((b): CityChoice => {
      const tech = possible.has(b.id) ? undefined : getTechnology(rules, b.requires ?? "");
      return {
        id: b.id,
        name: b.name,
        kind: "building",
        detail: describeBuilding(b),
        turns: turnsFor(b.id),
        lack: possible.has(b.id) ? null : `needs ${tech?.name ?? "a technology"}`,
        ...(tech ? { techId: tech.id } : {}),
      };
    });
  const open = new Set(availableWonders(state, rules, city.ownerId).map((w) => w.id));
  const wonders = rules.wonders.wonders
    .filter((w) => !state.wonders[w.id] && near(w.requires))
    .map((w): CityChoice => {
      const locked = !open.has(w.id);
      return {
        id: w.id,
        name: w.name,
        kind: "wonder",
        detail: w.effects.map(describeEffect).join(", "),
        turns: turnsFor(w.id),
        lack: locked ? `needs ${getTechnology(rules, w.requires ?? "")?.name ?? "a technology"}` : null,
        ...(locked && w.requires ? { techId: w.requires } : {}),
      };
    });
  return [...units, ...buildings, ...wonders];
}

export function turnsText(turns: number | null): string {
  return turns === null ? "–" : `${turns} ${turns === 1 ? "turn" : "turns"}`;
}
