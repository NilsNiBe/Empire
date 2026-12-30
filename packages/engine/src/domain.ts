import { cityAt } from "./cities";

import { hexNeighbors, type Hex } from "./hex";
import { getTile } from "./map";
import type { GameRules, GameState } from "./state";
import { getUnitType, type Unit, type UnitType } from "./units";

/**
 * Land, sea and air. Ships keep to the water and call at own harbors. Aircraft
 * fly over everything, but every flight ends at an own airfield; from there
 * they strike at a distance. Land units cross water aboard ships (transport.ts).
 */

export type Domain = "land" | "sea" | "air";

/** How something gets from hex to hex; "landing" is a land unit on the water without a ship. */
export type MoveMode = Domain | "landing" | "supply";

export function domainOf(type: UnitType): Domain {
  return (type.domain as Domain | undefined) ?? "land";
}

export function unitDomain(rules: GameRules, unit: Unit): Domain {
  return domainOf(getUnitType(rules.units, unit.typeId));
}

/** Units that were at sea on their own when ships became necessary (older saves) may still reach a shore. */
export function moveMode(state: GameState, rules: GameRules, unit: Unit): MoveMode {
  const domain = unitDomain(rules, unit);
  return domain === "land" && !unit.aboard && isWater(state, rules, unit.hex) ? "landing" : domain;
}

export function isWater(state: GameState, rules: GameRules, h: Hex): boolean {
  const id = getTile(state.map, h)?.terrainId;
  return rules.terrain.terrains.find((t) => t.id === id)?.water === true;
}

export function isCoastal(state: GameState, rules: GameRules, h: Hex): boolean {
  return hexNeighbors(h).some((n) => isWater(state, rules, n));
}

/** A land unit on the water: it cannot fight and hardly defends itself. */
export function isEmbarked(state: GameState, rules: GameRules, unit: Unit): boolean {
  return unitDomain(rules, unit) === "land" && isWater(state, rules, unit.hex);
}

export type BaseRejection = { readonly ok: false; readonly reason: "needs-base"; readonly buildingId: string };

/** Why ships and aircraft cannot end a move on `h`: they need an own city with their base; ships may also stay at sea. */
export function checkBase(state: GameState, rules: GameRules, unit: Unit, h: Hex): BaseRejection | null {
  const type = getUnitType(rules.units, unit.typeId);
  const domain = domainOf(type);
  if (domain === "land" || (domain === "sea" && !cityAt(state, h))) return null;
  const city = cityAt(state, h);
  const base = type.needsBuilding;
  if (city?.ownerId === unit.ownerId && (!base || city.buildings.includes(base))) return null;
  return { ok: false, reason: "needs-base", buildingId: base ?? "" };
}
