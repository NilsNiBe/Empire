import { getUnitType, unitsAt, type GameRules, type GameState, type Hex } from "@empire/engine";
import { HEX_SIZE, hexToPixel, pixelToHex, type Point } from "./layout";
import { footprintHeight, layoutUnits, type UnitBox } from "./unitLayout";

/**
 * Layout of the units on one hex, relative to the hex center. Shared by map
 * drawing, click hit-testing and the enlarged hex detail view so all three
 * always agree.
 */
export function layoutHexUnits(state: GameState, rules: GameRules, h: Hex, size = HEX_SIZE): UnitBox[] {
  const items = unitsAt(state, h).map((u) => ({ id: u.id, spaceCost: getUnitType(rules.units, u.typeId).spaceCost }));
  return layoutUnits(items, size);
}

/** Id of the unit drawn at a world point (symbol or HP bar), or null. */
export function unitAtPoint(state: GameState, rules: GameRules, p: Point): string | null {
  const h = pixelToHex(p);
  const center = hexToPixel(h);
  const x = p.x - center.x;
  const y = p.y - center.y;
  const hit = layoutHexUnits(state, rules, h).find(
    (b) => x >= b.x && x <= b.x + b.width && y >= b.y && y <= b.y + footprintHeight(b),
  );
  return hit?.id ?? null;
}
