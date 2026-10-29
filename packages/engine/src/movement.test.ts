import { describe, expect, it } from "vitest";
import combatRules from "@empire/data/combat.json";
import cityRules from "@empire/data/cities.json";
import technologyRules from "@empire/data/technologies.json";
import terrainRules from "@empire/data/terrain.json";
import unitRules from "@empire/data/units.json";
import { applyAction } from "./actions";
import { offsetToHex, type Hex } from "./hex";
import { loadMap, type MapDefinition } from "./map";
import { moveTargets, planMove } from "./movement";
import { createGameState, placeUnit, type GameRules, type GameState } from "./state";

const rules: GameRules = { terrain: terrainRules, units: unitRules, combat: combatRules, cities: cityRules, technologies: technologyRules };
const players = [
  { id: "p1", name: "Red" },
  { id: "p2", name: "Blue" },
];

/** Single-row map: hexes only connect left/right, which makes paths obvious. */
function rowState(row: string, rivers: MapDefinition["rivers"] = []): GameState {
  const def: MapDefinition = { id: "row", name: "Row", width: row.length, height: 1, rows: [row], rivers };
  return createGameState(loadMap(def, rules.terrain), players);
}

const col = (c: number): Hex => offsetToHex({ col: c, row: 0 });

function place(state: GameState, typeId: string, c: number, ownerId = "p1"): GameState {
  return placeUnit(state, rules, { ownerId, typeId, hex: col(c) });
}

describe("planMove", () => {
  it("sums terrain costs along the path", () => {
    const state = place(rowState(".f..."), "infantry", 0);
    expect(planMove(state, rules, "u1", col(2))).toEqual({ ok: true, path: [col(0), col(1), col(2)], cost: 3 });
  });

  it("adds the river crossing cost", () => {
    const state = place(rowState("....", [[[[0, 0], [1, 0]]]]), "infantry", 0);
    expect(planMove(state, rules, "u1", col(1))).toMatchObject({ ok: true, cost: 2 });
  });

  it("is strict: a path may not cost more than the movement points left", () => {
    let state = place(rowState(".m..."), "infantry", 0); // 3 MP
    state = place(state, "artillery", 0); // 2 MP
    expect(planMove(state, rules, "u1", col(1))).toMatchObject({ ok: true, cost: 3 });
    expect(planMove(state, rules, "u2", col(1))).toEqual({ ok: false, reason: "too-far", cost: 3, movesLeft: 2 });
  });

  it("passes through a full friendly hex but cannot end there", () => {
    let state = rowState(".....");
    state = place(state, "infantry", 0);
    state = place(state, "heavy_tank", 1);
    state = place(state, "heavy_tank", 1);
    expect(planMove(state, rules, "u1", col(2))).toMatchObject({ ok: true, cost: 2 });
    expect(planMove(state, rules, "u1", col(1))).toEqual({ ok: false, reason: "no-space", needed: 2, free: 0 });
  });

  it("cannot pass through or enter enemy hexes", () => {
    let state = rowState(".....");
    state = place(state, "infantry", 0);
    state = place(state, "infantry", 1, "p2");
    expect(planMove(state, rules, "u1", col(2))).toEqual({ ok: false, reason: "unreachable" });
    expect(planMove(state, rules, "u1", col(1))).toMatchObject({ ok: false, reason: "enemy-occupied" });
  });

  it("is not affected by merely adjacent enemies", () => {
    const free = place(rowState("....."), "infantry", 0);
    const withEnemyNearby = place(free, "infantry", 3, "p2");
    expect(planMove(withEnemyNearby, rules, "u1", col(2))).toEqual(planMove(free, rules, "u1", col(2)));
  });

  it("rejects unknown units, off-map targets and the current hex", () => {
    const state = place(rowState("..."), "infantry", 0);
    expect(planMove(state, rules, "u9", col(1))).toEqual({ ok: false, reason: "unknown-unit" });
    expect(planMove(state, rules, "u1", col(7))).toEqual({ ok: false, reason: "off-map" });
    expect(planMove(state, rules, "u1", col(0))).toEqual({ ok: false, reason: "same-hex" });
  });
});

describe("moveTargets", () => {
  it("lists hexes within movement points, excluding full and enemy hexes", () => {
    let state = rowState("......");
    state = place(state, "infantry", 0); // 3 MP
    state = place(state, "heavy_tank", 1);
    state = place(state, "heavy_tank", 1);
    const targets = moveTargets(state, rules, "u1").map((t) => t.hex);
    expect(targets).toEqual([col(2), col(3)]);
  });
});

describe("applyAction moveUnit", () => {
  it("moves the unit, spends movement points and keeps the old state", () => {
    const before = place(rowState("....."), "infantry", 0);
    const result = applyAction(before, rules, { type: "moveUnit", unitId: "u1", to: col(2) });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.units.u1).toMatchObject({ hex: col(2), movesLeft: 1 });
    expect(before.units.u1).toMatchObject({ hex: col(0), movesLeft: 3 });
    expect(JSON.parse(JSON.stringify(result.state))).toEqual(result.state);
  });

  it("rejects a second move beyond the remaining points with a reason", () => {
    const start = place(rowState("....."), "infantry", 0);
    const first = applyAction(start, rules, { type: "moveUnit", unitId: "u1", to: col(2) });
    if (!first.ok) throw new Error("first move failed");
    const second = applyAction(first.state, rules, { type: "moveUnit", unitId: "u1", to: col(4) });
    expect(second).toEqual({ ok: false, rejection: { ok: false, reason: "too-far", cost: 2, movesLeft: 1 } });
  });
});
