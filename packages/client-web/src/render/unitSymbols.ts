import { EXPERIENCE_LEVELS, type Experience } from "@empire/engine";
import type { Point } from "./layout";

/**
 * NATO-like unit type symbols as renderer-neutral geometry, so the Pixi map,
 * the SVG detail view (and any future renderer) draw identical symbols.
 */
export type SymbolShape =
  | { readonly kind: "line"; readonly points: readonly Point[] }
  | { readonly kind: "dot"; readonly cx: number; readonly cy: number; readonly r: number }
  | { readonly kind: "ring"; readonly cx: number; readonly cy: number; readonly rx: number; readonly ry: number };

/** HP bar fill color: green, yellow, red. */
export function hpColor(ratio: number): string {
  if (ratio > 0.66) return "#4caf50";
  if (ratio > 0.33) return "#f1c40f";
  return "#e74c3c";
}

/** Stroke width for symbol lines in a box of height `h`. */
export function symbolStrokeWidth(h: number): number {
  return Math.max(1, h * 0.12);
}

/** Color of the experience pips. */
export const PIP_COLOR = "#ffd54a";

/** Centers of the experience pips along the upper left edge: none for recruits, up to three for elite units. */
export function experiencePips(experience: Experience, x: number, y: number, h: number): { readonly r: number; readonly centers: readonly Point[] } {
  const r = Math.max(1.3, h * 0.09);
  const count = EXPERIENCE_LEVELS.indexOf(experience);
  return { r, centers: Array.from({ length: count }, (_, i) => ({ x: x + r * 1.6 + i * r * 2.6, y: y + r * 1.6 })) };
}

/** Shapes for the symbol of `typeId` inside the unit rectangle (x, y, w, h). */
export function unitSymbolShapes(typeId: string, x: number, y: number, w: number, h: number): SymbolShape[] {
  const cx = x + w / 2;
  const cy = y + h / 2;
  // Inner frame keeps symbols off the border.
  const ix = x + w * 0.15;
  const iy = y + h * 0.2;
  const iw = w * 0.7;
  const ih = h * 0.6;

  switch (typeId) {
    case "infantry":
      return [
        { kind: "line", points: [{ x: ix, y: iy }, { x: ix + iw, y: iy + ih }] },
        { kind: "line", points: [{ x: ix + iw, y: iy }, { x: ix, y: iy + ih }] },
      ];
    case "cavalry":
      return [{ kind: "line", points: [{ x: ix, y: iy + ih }, { x: ix + iw, y: iy }] }];
    case "hussars":
      // Cavalry with a second stroke: elite light horse.
      return [
        { kind: "line", points: [{ x: ix, y: iy + ih }, { x: ix + iw, y: iy }] },
        { kind: "line", points: [{ x: ix, y: iy + ih * 0.5 }, { x: ix + iw * 0.5, y: iy }] },
      ];
    case "grenadiers":
      // Infantry cross with a grenade dot.
      return [
        { kind: "line", points: [{ x: ix, y: iy }, { x: ix + iw, y: iy + ih }] },
        { kind: "line", points: [{ x: ix + iw, y: iy }, { x: ix, y: iy + ih }] },
        { kind: "dot", cx, cy, r: Math.min(w, h) * 0.12 },
      ];
    case "artillery":
      return [{ kind: "dot", cx, cy, r: Math.min(w, h) * 0.18 }];
    case "tank":
      return [{ kind: "ring", cx, cy, rx: iw / 2, ry: ih / 2 }];
    case "heavy_tank":
      return [
        { kind: "ring", cx, cy, rx: iw / 2, ry: ih / 2 },
        { kind: "ring", cx, cy, rx: iw * 0.3, ry: ih * 0.25 },
      ];
    case "pioneers": {
      const top = cy - ih * 0.2;
      const bottom = cy + ih * 0.3;
      const left = ix + iw * 0.1;
      const right = ix + iw * 0.9;
      return [
        {
          kind: "line",
          points: [
            { x: left, y: bottom },
            { x: left, y: top },
            { x: right, y: top },
            { x: right, y: bottom },
          ],
        },
        { kind: "line", points: [{ x: cx, y: top }, { x: cx, y: bottom }] },
      ];
    }
    case "settlers": {
      // House outline: a city to be.
      const left = ix + iw * 0.2;
      const right = ix + iw * 0.8;
      const bottom = iy + ih;
      const eaves = iy + ih * 0.45;
      return [
        {
          kind: "line",
          points: [
            { x: left, y: bottom },
            { x: left, y: eaves },
            { x: cx, y: iy },
            { x: right, y: eaves },
            { x: right, y: bottom },
            { x: left, y: bottom },
          ],
        },
      ];
    }
    case "anti_tank":
      // Inverted V: the NATO anti-tank sign.
      return [{ kind: "line", points: [{ x: ix, y: iy + ih }, { x: cx, y: iy }, { x: ix + iw, y: iy + ih }] }];
    case "mechanized_infantry":
      // Infantry cross inside the armor ring.
      return [
        { kind: "ring", cx, cy, rx: iw / 2, ry: ih / 2 },
        { kind: "line", points: [{ x: cx - iw * 0.3, y: cy - ih * 0.3 }, { x: cx + iw * 0.3, y: cy + ih * 0.3 }] },
        { kind: "line", points: [{ x: cx + iw * 0.3, y: cy - ih * 0.3 }, { x: cx - iw * 0.3, y: cy + ih * 0.3 }] },
      ];
    default:
      return [];
  }
}
