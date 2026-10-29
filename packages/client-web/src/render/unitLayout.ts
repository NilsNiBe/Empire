import { HEX_SIZE } from "./layout";

/**
 * Places the units of one hex as separate boxes whose AREA is proportional to
 * their space cost (design doc 3.3). Pure function: same input, same layout.
 * Positions are purely visual and carry no tactical meaning.
 */

export type LayoutItem = { readonly id: string; readonly spaceCost: number };

/** Symbol rectangle relative to the hex center; the HP bar sits right below it. */
export type UnitBox = { readonly id: string; x: number; y: number; readonly width: number; readonly height: number };

/** World px² per internal space point at HEX_SIZE (tuned so every legal 12-point hex fits). */
export const AREA_PER_SPACE_POINT = 60;
const ASPECT = 1.5;
export const HP_BAR_GAP = 1;
export const HP_BAR_HEIGHT = 3;
const UNIT_GAP = 2;
/** Keep boxes this far inside the hex outline. */
const HEX_MARGIN = 2;
const SQRT3 = Math.sqrt(3);

export function unitBoxSize(spaceCost: number, size = HEX_SIZE): { width: number; height: number } {
  const area = AREA_PER_SPACE_POINT * spaceCost * (size / HEX_SIZE) ** 2;
  return { width: Math.sqrt(area * ASPECT), height: Math.sqrt(area / ASPECT) };
}

/** Outer box height including the HP bar below the symbol. */
export function footprintHeight(box: { height: number }): number {
  return box.height + HP_BAR_GAP + HP_BAR_HEIGHT;
}

export function layoutUnits(items: readonly LayoutItem[], size = HEX_SIZE): UnitBox[] {
  // Largest first; Array.prototype.sort is stable, so equal sizes keep their input order.
  const sorted = [...items].sort((a, b) => b.spaceCost - a.spaceCost);
  // Try the widest rows first and narrow them until everything fits inside the hex.
  for (let rowLimit = size * SQRT3; rowLimit > 0; rowLimit -= 1) {
    const boxes = arrangeInRows(sorted, rowLimit, size);
    if (boxes.every((b) => boxFitsInHex(b, size))) return boxes;
  }
  // Only reachable if the hex holds more than its capacity: one unit per row.
  return arrangeInRows(sorted, 0, size);
}

function arrangeInRows(items: readonly LayoutItem[], rowLimit: number, size: number): UnitBox[] {
  const rows: UnitBox[][] = [];
  let rowWidth = 0;
  for (const item of items) {
    const box: UnitBox = { id: item.id, x: 0, y: 0, ...unitBoxSize(item.spaceCost, size) };
    const current = rows[rows.length - 1];
    if (current && rowWidth + UNIT_GAP + box.width <= rowLimit) {
      current.push(box);
      rowWidth += UNIT_GAP + box.width;
    } else {
      rows.push([box]);
      rowWidth = box.width;
    }
  }

  const rowHeights = rows.map((row) => Math.max(...row.map(footprintHeight)));
  const totalHeight = rowHeights.reduce((sum, h) => sum + h, 0) + UNIT_GAP * (rows.length - 1);
  let top = -totalHeight / 2;
  rows.forEach((row, i) => {
    const rowHeight = rowHeights[i]!;
    const width = row.reduce((sum, b) => sum + b.width, 0) + UNIT_GAP * (row.length - 1);
    let left = -width / 2;
    for (const box of row) {
      box.x = left;
      box.y = top + (rowHeight - footprintHeight(box)) / 2;
      left += box.width + UNIT_GAP;
    }
    top += rowHeight + UNIT_GAP;
  });
  return rows.flat();
}

/** Whether the box including its HP bar lies inside the (inset) pointy-top hex. */
export function boxFitsInHex(box: UnitBox, size = HEX_SIZE): boolean {
  const inner = size - HEX_MARGIN;
  const corners = [
    [box.x, box.y],
    [box.x + box.width, box.y],
    [box.x, box.y + footprintHeight(box)],
    [box.x + box.width, box.y + footprintHeight(box)],
  ] as const;
  return corners.every(([x, y]) => Math.abs(x) <= (inner * SQRT3) / 2 && Math.abs(y) + Math.abs(x) / SQRT3 <= inner);
}
