import type { Graphics } from "pixi.js";

const LINE = { width: 1.2, color: 0xffffff };

/** Draws a NATO-like type symbol inside the unit rectangle (x, y, w, h). */
export function drawUnitSymbol(g: Graphics, typeId: string, x: number, y: number, w: number, h: number): void {
  const cx = x + w / 2;
  const cy = y + h / 2;
  // Inner frame keeps symbols off the border.
  const ix = x + w * 0.15;
  const iy = y + h * 0.2;
  const iw = w * 0.7;
  const ih = h * 0.6;

  switch (typeId) {
    case "infantry":
      g.moveTo(ix, iy).lineTo(ix + iw, iy + ih).moveTo(ix + iw, iy).lineTo(ix, iy + ih).stroke(LINE);
      break;
    case "cavalry":
      g.moveTo(ix, iy + ih).lineTo(ix + iw, iy).stroke(LINE);
      break;
    case "artillery":
      g.circle(cx, cy, Math.min(w, h) * 0.18).fill(0xffffff);
      break;
    case "tank":
      g.ellipse(cx, cy, iw / 2, ih / 2).stroke(LINE);
      break;
    case "heavy_tank":
      g.ellipse(cx, cy, iw / 2, ih / 2).stroke(LINE);
      g.ellipse(cx, cy, iw * 0.3, ih * 0.25).stroke(LINE);
      break;
    case "pioneers": {
      const top = cy - ih * 0.2;
      const bottom = cy + ih * 0.3;
      g.moveTo(ix + iw * 0.1, bottom)
        .lineTo(ix + iw * 0.1, top)
        .lineTo(ix + iw * 0.9, top)
        .lineTo(ix + iw * 0.9, bottom)
        .moveTo(cx, top)
        .lineTo(cx, bottom)
        .stroke(LINE);
      break;
    }
  }
}
