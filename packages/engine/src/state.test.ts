import { describe, expect, it } from "vitest";
import combatRules from "@empire/data/combat.json";
import cityRules from "@empire/data/cities.json";
import technologyRules from "@empire/data/technologies.json";
import terrainRules from "@empire/data/terrain.json";
import unitRules from "@empire/data/units.json";
import { hex } from "./hex";
import { loadMap, type MapDefinition } from "./map";
import { canFit, createGameState, placeUnit, unitsAt, usedSpace, type GameRules, type GameState } from "./state";
import { RuleError } from "./units";

const rules: GameRules = { terrain: terrainRules, units: unitRules, combat: combatRules, cities: cityRules, technologies: technologyRules };

const smallMap: MapDefinition = { id: "small", name: "Small", width: 4, height: 3, rows: ["....", "....", "...."], rivers: [] };

const players = [
  { id: "p1", name: "Red" },
  { id: "p2", name: "Blue" },
];

function emptyState(): GameState {
  return createGameState(loadMap(smallMap, rules.terrain), players);
}

const A = hex(1, 0);
const B = hex(2, 0);

function place(state: GameState, typeId: string, at = A, ownerId = "p1"): GameState {
  return placeUnit(state, rules, { ownerId, typeId, hex: at });
}

describe("hex capacity (design doc 3.3)", () => {
  it("fits 2 infantry + cavalry + artillery (11 of 12) but no further tank", () => {
    let state = emptyState();
    for (const t of ["infantry", "infantry", "cavalry", "artillery"]) state = place(state, t);

    expect(usedSpace(state, rules, A)).toBe(11);
    expect(canFit(state, rules, "tank", "p1", A)).toEqual({ ok: false, reason: "no-space", needed: 4, free: 1 });
    expect(canFit(state, rules, "infantry", "p1", A)).toMatchObject({ ok: false, reason: "no-space" });
    expect(() => place(state, "tank")).toThrow(RuleError);
  });

  it("allows exactly filling a hex", () => {
    const state = place(place(emptyState(), "heavy_tank"), "heavy_tank");
    expect(usedSpace(state, rules, A)).toBe(12);
  });

  it("damaged units keep their space cost", () => {
    const healthy = place(emptyState(), "tank");
    const damaged = placeUnit(emptyState(), rules, { ownerId: "p1", typeId: "tank", hex: A, currentHp: 3 });
    expect(usedSpace(damaged, rules, A)).toBe(usedSpace(healthy, rules, A));
  });

  it("ignores the moving unit itself when re-checking its own hex", () => {
    const state = place(place(emptyState(), "heavy_tank"), "heavy_tank");
    expect(canFit(state, rules, "heavy_tank", "p1", A, "u1")).toEqual({ ok: true });
  });
});

describe("ownership and bounds", () => {
  it("rejects hexes held by another player", () => {
    const state = place(emptyState(), "infantry", B, "p2");
    expect(canFit(state, rules, "infantry", "p1", B)).toMatchObject({ ok: false, reason: "enemy-occupied" });
  });

  it("rejects hexes off the map", () => {
    expect(canFit(emptyState(), rules, "infantry", "p1", hex(-5, 0))).toEqual({ ok: false, reason: "off-map" });
  });

  it("rejects unknown unit types and players", () => {
    expect(() => place(emptyState(), "dragon")).toThrow(/Unknown unit type/);
    expect(() => place(emptyState(), "infantry", A, "p9")).toThrow(/Unknown player/);
  });

  it("rejects invalid starting HP", () => {
    expect(() => placeUnit(emptyState(), rules, { ownerId: "p1", typeId: "infantry", hex: A, currentHp: 0 })).toThrow();
    expect(() => placeUnit(emptyState(), rules, { ownerId: "p1", typeId: "infantry", hex: A, currentHp: 11 })).toThrow();
  });
});

describe("placeUnit", () => {
  it("assigns sequential ids, full HP and keeps the old state unchanged", () => {
    const before = emptyState();
    const after = place(place(before, "infantry"), "cavalry", B);
    expect(Object.keys(before.units)).toHaveLength(0);
    expect(after.units.u1).toMatchObject({ typeId: "infantry", currentHp: 10, experience: "recruit" });
    expect(after.units.u2).toMatchObject({ typeId: "cavalry", hex: B });
    expect(after.nextUnitId).toBe(3);
  });

  it("lists units on a hex in creation order", () => {
    const state = place(place(place(emptyState(), "artillery"), "infantry", B), "infantry");
    expect(unitsAt(state, A).map((u) => u.id)).toEqual(["u1", "u3"]);
  });

  it("keeps state JSON-serializable", () => {
    const state = place(place(emptyState(), "infantry"), "tank", B);
    expect(JSON.parse(JSON.stringify(state))).toEqual(state);
  });
});
