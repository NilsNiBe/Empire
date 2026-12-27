import { cityAt } from "./cities";
import { effectTotal } from "./effects";
import { hexNeighbors, type Hex } from "./hex";
import { getTile } from "./map";
import type { GameRules, GameState } from "./state";
import { getUnitType, type Unit, type UnitType } from "./units";

/**
 * Land, sea and air. Ships keep to the water and call at own harbors. Aircraft
 * fly over everything, but every flight ends at an own airfield; from there
 * they strike at a distance. Land units cross water once their player knows
 * how (effect "embark"), slowly and nearly defenseless.
 */

export type Domain = "land" | "sea" | "air";

/** How something gets from hex to hex; "landing" is a land unit that may cross water. */
export type MoveMode = Domain | "landing" | "supply";

export function domainOf(type: UnitType): Domain {
  return (type.domain as Domain | undefined) ?? "land";
}

export function unitDomain(rules: GameRules, unit: Unit): Domain {
  return domainOf(getUnitType(rules.units, unit.typeId));
}

export function canEmbark(state: GameState, rules: GameRules, playerId: string): boolean {
  return effectTotal(state, rules, playerId, "embark") > 0;
}

export function moveMode(state: GameState, rules: GameRules, unit: Unit): MoveMode {
  const domain = unitDomain(rules, unit);
  return domain === "land" && canEmbark(state, rules, unit.ownerId) ? "landing" : domain;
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
