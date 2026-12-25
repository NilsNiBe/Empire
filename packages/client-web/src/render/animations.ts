import type { CombatEvent, GameEvent, GameState, Hex } from "@empire/engine";
import { hexEquals } from "@empire/engine";
import { hexToPixel, type Point } from "./layout";

/** Timing and planning of map animations, independent of the drawing library. */

/** What the last action showed to the viewer; `id` changes with every action. */
export type MapEffects = { readonly id: number; readonly events: readonly GameEvent[]; readonly before: GameState };

export type UnitSlide = { readonly unitId: string; readonly from: Point; readonly to: Point; readonly duration: number };

const MS_PER_HEX = 90;
const MIN_SLIDE_MS = 160;
const MAX_SLIDE_MS = 420;

function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Units that changed their hex between two states and are visible in both. */
export function planSlides(before: GameState, after: GameState): UnitSlide[] {
  const slides: UnitSlide[] = [];
  const step = distance(hexToPixel({ q: 0, r: 0 }), hexToPixel({ q: 1, r: 0 }));
  for (const unit of Object.values(after.units)) {
    const old = before.units[unit.id];
    if (!old || hexEquals(old.hex, unit.hex)) continue;
    const from = hexToPixel(old.hex);
    const to = hexToPixel(unit.hex);
    const duration = Math.min(MAX_SLIDE_MS, Math.max(MIN_SLIDE_MS, (distance(from, to) / step) * MS_PER_HEX));
    slides.push({ unitId: unit.id, from, to, duration });
  }
  return slides;
}

export type CombatEffect = {
  readonly attackerHex: Hex;
  readonly targetHex: Hex;
  readonly ranged: boolean;
  readonly damageDealt: number;
  readonly damageTaken: number | null;
  readonly targetDestroyed: boolean;
  readonly attackerDestroyed: boolean;
};

/** Fights between units the viewer saw. */
export function combatEffects(events: readonly GameEvent[], before: GameState): CombatEffect[] {
  return events
    .filter((e): e is CombatEvent => e.type === "combat")
    .flatMap((e) => {
      const attacker = before.units[e.attackerId];
      const target = before.units[e.targetId];
      if (!attacker || !target) return [];
      return [
        {
          attackerHex: attacker.hex,
          targetHex: target.hex,
          ranged: e.kind === "ranged",
          damageDealt: e.damageDealt,
          damageTaken: e.damageTaken,
          targetDestroyed: e.targetDestroyed,
          attackerDestroyed: e.attackerDestroyed,
        },
      ];
    });
}

/** Whether the step from `before` to `after` shows anything worth pausing for. */
export function isWorthWatching(before: GameState, after: GameState, events: readonly GameEvent[]): boolean {
  return planSlides(before, after).length > 0 || combatEffects(events, before).length > 0;
}

/** Slow start and end. */
export function ease(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2;
}
