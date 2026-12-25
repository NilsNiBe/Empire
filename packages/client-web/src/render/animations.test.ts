import { applyAction, offsetToHex, type GameState } from "@empire/engine";
import { describe, expect, it } from "vitest";
import { DEFAULT_GAME, newGame, rules } from "../game/content";
import { combatEffects, ease, isWorthWatching, planSlides } from "./animations";

const start = newGame({ ...DEFAULT_GAME, map: "small", seed: 1 });
const cavalry = Object.values(start.units).find((u) => u.ownerId === "p1" && u.typeId === "cavalry")!;

describe("map animations", () => {
  it("slide units that moved and stay visible", () => {
    const result = applyAction(start, rules, { type: "moveUnit", unitId: cavalry.id, to: offsetToHex({ col: 5, row: 2 }) });
    if (!result.ok) throw new Error(result.rejection.reason);
    expect(planSlides(start, result.state).map((s) => s.unitId)).toEqual([cavalry.id]);
    expect(isWorthWatching(start, result.state, result.events)).toBe(true);
    const { [cavalry.id]: _gone, ...hidden } = start.units;
    expect(planSlides({ ...start, units: hidden }, result.state)).toEqual([]);
    expect(isWorthWatching(start, start, [])).toBe(false);
  });

  it("show fights only between units the viewer saw", () => {
    const enemy = Object.values(start.units).find((u) => u.ownerId === "p2")!;
    const event = {
      type: "combat",
      kind: "melee",
      attackerId: enemy.id,
      targetId: cavalry.id,
      damageDealt: 2,
      damageTaken: null,
      targetDestroyed: false,
      attackerDestroyed: false,
    } as const;
    expect(combatEffects([event], start)).toMatchObject([{ attackerHex: enemy.hex, targetHex: cavalry.hex }]);
    const { [enemy.id]: _unseen, ...seen } = start.units;
    expect(combatEffects([event], { ...start, units: seen } as GameState)).toEqual([]);
  });

  it("ease from 0 to 1", () => {
    expect([ease(0), ease(0.5), ease(1)]).toEqual([0, 0.5, 1]);
  });
});
