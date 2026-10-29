import { describe, expect, it } from "vitest";
import combatRules from "@empire/data/combat.json";
import cityRules from "@empire/data/cities.json";
import technologyRules from "@empire/data/technologies.json";
import terrainRules from "@empire/data/terrain.json";
import unitRules from "@empire/data/units.json";
import { applyAction } from "./actions";
import { offsetToHex, type Hex } from "./hex";
import { loadMap } from "./map";
import { groupMoveTargets, moveTargets, planGroupMove } from "./movement";
import { createGameState, placeUnit, type GameRules, type GameState } from "./state";

const rules: GameRules = { terrain: terrainRules, units: unitRules, combat: combatRules, cities: cityRules, technologies: technologyRules };
const players = [
  { id: "p1", name: "Red" },
  { id: "p2", name: "Blue" },
];
const col = (c: number): Hex => offsetToHex({ col: c, row: 0 });

function rowState(row = "........"): GameState {
  const map = loadMap({ id: "row", name: "Row", width: row.length, height: 1, rows: [row], rivers: [] }, rules.terrain);
  return createGameState(map, players);
}

function place(state: GameState, typeId: string, c: number, ownerId = "p1"): GameState {
  return placeUnit(state, rules, { ownerId, typeId, hex: col(c) });
}

describe("planGroupMove", () => {
  it("moves units from one hex together, each paying its own path cost", () => {
    let state = place(rowState(".f......"), "infantry", 0); // u1, 3 MP
    state = place(state, "cavalry", 0); // u2, 5 MP
    const plan = planGroupMove(state, rules, ["u1", "u2"], col(2));
    expect(plan).toEqual({
      ok: true,
      moves: [
        { unitId: "u1", path: [col(0), col(1), col(2)], cost: 3 },
        { unitId: "u2", path: [col(0), col(1), col(2)], cost: 3 },
      ],
    });
  });

  it("is limited by the slowest units and names all of them", () => {
    let state = place(rowState(), "cavalry", 0); // u1, 5 MP
    state = place(state, "artillery", 0); // u2, 2 MP
    state = place(state, "infantry", 0); // u3, 3 MP
    expect(planGroupMove(state, rules, ["u1", "u2", "u3"], col(4))).toEqual({
      ok: false,
      reason: "units-blocked",
      blocked: [
        { unitId: "u2", problem: { ok: false, reason: "too-far", cost: 4, movesLeft: 2 } },
        { unitId: "u3", problem: { ok: false, reason: "too-far", cost: 4, movesLeft: 3 } },
      ],
    });
  });

  it("combines units from several hexes", () => {
    let state = place(rowState(), "infantry", 0); // u1
    state = place(state, "infantry", 4); // u2
    const plan = planGroupMove(state, rules, ["u1", "u2"], col(2));
    expect(plan.ok && plan.moves.map((m) => m.cost)).toEqual([2, 2]);
  });

  it("needs room for the whole group, counting members already on the destination", () => {
    let state = place(rowState(), "heavy_tank", 2); // u1, already there: 6 of 12
    state = place(state, "tank", 1); // u2: 4
    state = place(state, "infantry", 1); // u3: 2
    expect(planGroupMove(state, rules, ["u1", "u2", "u3"], col(2))).toMatchObject({ ok: true });

    state = place(state, "infantry", 1); // u4: 2 more -> 8 needed, 6 free
    expect(planGroupMove(state, rules, ["u2", "u3", "u4"], col(2))).toEqual({
      ok: false,
      reason: "group-no-space",
      needed: 8,
      free: 6,
    });
  });

  it("rejects mixed owners, enemy destinations and empty groups", () => {
    let state = place(rowState(), "infantry", 0);
    state = place(state, "infantry", 3, "p2");
    expect(planGroupMove(state, rules, ["u1", "u2"], col(1))).toEqual({ ok: false, reason: "mixed-owners" });
    expect(planGroupMove(state, rules, ["u1"], col(3))).toMatchObject({ reason: "enemy-occupied" });
    expect(planGroupMove(state, rules, [], col(1))).toEqual({ ok: false, reason: "empty-group" });
  });
});

describe("groupMoveTargets", () => {
  it("equals moveTargets for a single unit", () => {
    const state = place(rowState(".f.m...."), "infantry", 2);
    const single = moveTargets(state, rules, "u1").map((t) => t.hex);
    expect(groupMoveTargets(state, rules, ["u1"])).toEqual(expect.arrayContaining(single));
    expect(groupMoveTargets(state, rules, ["u1"])).toHaveLength(single.length);
  });

  it("only includes hexes every member can reach", () => {
    let state = place(rowState(), "cavalry", 0);
    state = place(state, "artillery", 0);
    expect(groupMoveTargets(state, rules, ["u1", "u2"])).toEqual(expect.arrayContaining([col(1), col(2)]));
    expect(groupMoveTargets(state, rules, ["u1", "u2"])).toHaveLength(2);
  });
});

describe("applyAction moveGroup", () => {
  it("moves all or nothing", () => {
    let state = place(rowState(), "cavalry", 0);
    state = place(state, "artillery", 0);
    const blocked = applyAction(state, rules, { type: "moveGroup", unitIds: ["u1", "u2"], to: col(3) });
    expect(blocked.ok).toBe(false);

    const result = applyAction(state, rules, { type: "moveGroup", unitIds: ["u1", "u2"], to: col(2) });
    if (!result.ok) throw new Error(result.rejection.reason);
    expect(result.state.units.u1).toMatchObject({ hex: col(2), movesLeft: 3 });
    expect(result.state.units.u2).toMatchObject({ hex: col(2), movesLeft: 0 });
  });

  it("rejects groups with units of another player", () => {
    let state = place(rowState(), "infantry", 0);
    state = place(state, "infantry", 5, "p2");
    expect(applyAction(state, rules, { type: "moveGroup", unitIds: ["u2"], to: col(4) })).toEqual({
      ok: false,
      rejection: { ok: false, reason: "not-your-unit" },
    });
  });
});
