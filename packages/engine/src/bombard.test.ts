import { describe, expect, it } from "vitest";
import combatRules from "@empire/data/combat.json";
import cityRules from "@empire/data/cities.json";
import technologyRules from "@empire/data/technologies.json";
import terrainRules from "@empire/data/terrain.json";
import unitRules from "@empire/data/units.json";
import { applyAction } from "./actions";
import { checkBombard, previewBombard } from "./combat";
import { hex, hexLine, offsetToHex } from "./hex";
import { loadMap } from "./map";
import { createGameState, placeUnit, type GameRules, type GameState, type UnitSpec } from "./state";

const rules: GameRules = {
  terrain: terrainRules,
  units: unitRules,
  combat: combatRules,
  cities: cityRules,
  technologies: technologyRules,
};
const col = (c: number) => offsetToHex({ col: c, row: 0 });

/** One row of terrain; units given as [owner, type, col]. Red (p1) artillery is always u1 at col 0. */
function setup(row: string, enemies: readonly [string, number][]): GameState {
  const map = loadMap({ id: "row", name: "Row", width: row.length, height: 1, rows: [row], rivers: [] }, rules.terrain);
  let state = createGameState(map, [
    { id: "p1", name: "Red" },
    { id: "p2", name: "Blue" },
  ]);
  const specs: UnitSpec[] = [
    { ownerId: "p1", typeId: "artillery", hex: col(0) },
    ...enemies.map(([typeId, c]) => ({ ownerId: "p2", typeId, hex: col(c) })),
  ];
  for (const spec of specs) state = placeUnit(state, rules, spec);
  return state;
}

describe("hexLine", () => {
  it("includes both ends and every hex in between", () => {
    expect(hexLine(hex(0, 0), hex(3, 0))).toEqual([hex(0, 0), hex(1, 0), hex(2, 0), hex(3, 0)]);
    expect(hexLine(hex(1, 1), hex(1, 1))).toEqual([hex(1, 1)]);
    expect(hexLine(hex(0, 0), hex(2, -1))).toHaveLength(3);
  });
});

describe("bombardment (design doc 7)", () => {
  it("hits a target two hexes away without a counterattack from melee units", () => {
    const state = setup("......", [["infantry", 2]]);
    const preview = previewBombard(state, rules, "u1", "u2");
    expect(preview).toMatchObject({ kind: "ranged", attack: { base: 8 }, counter: null });
    const result = applyAction(state, rules, { type: "bombard", attackerId: "u1", targetId: "u2" });
    if (!result.ok) throw new Error(result.rejection.reason);
    expect(result.events[0]).toMatchObject({ type: "combat", kind: "ranged", damageTaken: null });
    expect(result.state.units.u1!.movesLeft).toBe(0);
    expect(result.state.units.u1!.currentHp).toBe(10);
  });

  it("draws counter fire from enemy artillery in range", () => {
    const state = setup("......", [["artillery", 2]]);
    const preview = previewBombard(state, rules, "u1", "u2");
    expect(preview && "counter" in preview && preview.counter).not.toBeNull();
  });

  it("is answered in melee when firing point-blank", () => {
    const state = setup("......", [["infantry", 1]]);
    const result = applyAction(state, rules, { type: "bombard", attackerId: "u1", targetId: "u2" });
    expect(result.ok && result.events[0]).toMatchObject({ kind: "ranged", damageTaken: expect.any(Number) });
  });

  it("explains why it cannot fire", () => {
    expect(checkBombard(setup("......", [["infantry", 3]]), rules, "u1", "u2")).toEqual({
      ok: false,
      reason: "out-of-range",
      distance: 3,
      range: 2,
    });
    expect(checkBombard(setup(".m....", [["infantry", 2]]), rules, "u1", "u2")).toEqual({
      ok: false,
      reason: "no-line-of-sight",
      blockedAt: col(1),
    });
    const moved = setup("......", [["infantry", 3]]);
    const afterMove = applyAction(moved, rules, { type: "moveUnit", unitId: "u1", to: col(1) });
    if (!afterMove.ok) throw new Error(afterMove.rejection.reason);
    expect(checkBombard(afterMove.state, rules, "u1", "u2")).toEqual({ ok: false, reason: "moved-this-turn" });
    const infantryFirst = setup("......", [["infantry", 2]]);
    const swapped = placeUnit(infantryFirst, rules, { ownerId: "p1", typeId: "infantry", hex: col(1) });
    expect(checkBombard(swapped, rules, "u3", "u2")).toEqual({ ok: false, reason: "cannot-bombard" });
  });
});
