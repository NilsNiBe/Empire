import { describe, expect, it } from "vitest";
import testMap from "@empire/data/maps/test-map.json";
import testScenario from "@empire/data/scenarios/test-scenario.json";
import { applyAction, type Action, type GameEvent } from "./actions";
import { cityProduction, turnsToComplete } from "./cities";
import { offsetToHex, type Hex } from "./hex";
import type { MapDefinition } from "./map";
import { loadScenario, type ScenarioDefinition } from "./scenario";
import { unitsAt, type GameState } from "./state";
import { canBuildUnit } from "./technology";
import { testRules } from "./testing";
import { getUnitType } from "./units";

const rules = testRules;
const start = loadScenario(testScenario as unknown as ScenarioDefinition, testMap as unknown as MapDefinition, rules);
const at = (col: number, row: number) => offsetToHex({ col, row });
const REDHOLD = at(2, 1);

function play(state: GameState, actions: readonly Action[]): { state: GameState; events: GameEvent[] } {
  const events: GameEvent[] = [];
  for (const action of actions) {
    const result = applyAction(state, rules, action);
    if (!result.ok) throw new Error(`Rejected: ${result.rejection.reason}`);
    state = result.state;
    events.push(...result.events);
  }
  return { state, events };
}

function teleport(state: GameState, unitIds: readonly string[], to: Hex): GameState {
  const units = { ...state.units };
  for (const id of unitIds) units[id] = { ...units[id]!, hex: to };
  return { ...state, units };
}

const ROUND: Action[] = [{ type: "endTurn" }, { type: "endTurn" }];

describe("city production", () => {
  it("adds base, capital, worked fields and effects", () => {
    // Red are the industrious Ardenians: +1 production per city.
    expect(cityProduction(start, rules, start.cities.c1!)).toEqual({
      parts: [
        { source: "base", amount: 3 },
        { source: "capital", amount: 2 },
        { source: "effects", amount: 1 },
      ],
      total: 6,
    });
    // Westford has two mountains and two forests around it; its two citizens work the forests.
    expect(cityProduction(start, rules, start.cities.c2!)).toEqual({
      parts: [
        { source: "base", amount: 3 },
        { source: "terrain", amount: 2 },
        { source: "effects", amount: 1 },
      ],
      total: 6,
    });
  });

  it("offers only what research has unlocked, without outdated units", () => {
    for (const player of ["p1", "p2"]) {
      const buildable = rules.units.unitTypes.filter((t) => canBuildUnit(start, rules, player, t.id)).map((t) => t.id);
      expect(buildable).toEqual(["settlers", "infantry"]);
      const beginner = { ...start, research: {} };
      expect(rules.units.unitTypes.filter((t) => canBuildUnit(beginner, rules, player, t.id)).map((t) => t.id)).toEqual(["settlers", "warriors"]);
    }
    expect(applyAction(start, rules, { type: "setProduction", cityId: "c1", unitTypeId: "warriors" })).toMatchObject({
      rejection: { reason: "obsolete", newTypeId: "infantry" },
    });
    expect(applyAction(start, rules, { type: "setProduction", cityId: "c1", unitTypeId: "cavalry" })).toMatchObject({
      rejection: { reason: "tech-missing", techId: "cavalry_tactics" },
    });
  });

  it("only lets the owner choose what a city builds", () => {
    const set = (cityId: string, unitTypeId: string | null) =>
      applyAction(start, rules, { type: "setProduction", cityId, unitTypeId });
    expect(set("c3", "infantry")).toMatchObject({ ok: false, rejection: { reason: "not-your-city" } });
    expect(set("c99", "infantry")).toMatchObject({ ok: false, rejection: { reason: "unknown-city" } });
    expect(set("c1", "dragon")).toMatchObject({ ok: false, rejection: { reason: "unknown-unit-type" } });
    const ok = set("c1", "infantry");
    expect(ok.ok && ok.state.cities.c1).toMatchObject({ producing: "infantry", progress: 0 });
  });

  it("builds the unit at the start of the owner's turn and keeps the overflow", () => {
    let { state } = play(start, [{ type: "setProduction", cityId: "c1", unitTypeId: "settlers" }]);
    expect(turnsToComplete(state, rules, state.cities.c1!)).toBe(2);

    state = play(state, ROUND).state;
    expect(state.cities.c1!.progress).toBe(6);
    expect(unitsAt(state, REDHOLD)).toEqual([]);

    const round2 = play(state, ROUND);
    const produced = unitsAt(round2.state, REDHOLD);
    expect(produced).toMatchObject([{ ownerId: "p1", typeId: "settlers", movesLeft: 2, currentHp: 6 }]);
    expect(round2.events.filter((e) => e.type === "unitProduced")).toEqual([{ type: "unitProduced", cityId: "c1", unitId: produced[0]!.id, unitTypeId: "settlers" }]);
    expect(round2.state.cities.c1).toMatchObject({ producing: "settlers", progress: 2 });
  });

  it("does not build during the other player's turn", () => {
    const { state } = play(start, [{ type: "setProduction", cityId: "c1", unitTypeId: "infantry" }, { type: "endTurn" }]);
    expect(state.cities.c1!.progress).toBe(0);
  });

  it("holds a finished unit while the city hex is full", () => {
    // Two heavy tanks fill Redhold completely.
    const cost = getUnitType(rules.units, "infantry").productionCost;
    let state = teleport(start, ["u5", "u6"], REDHOLD);
    state = { ...state, cities: { ...state.cities, c1: { ...state.cities.c1!, progress: cost - 1 } } };
    state = play(state, [{ type: "setProduction", cityId: "c1", unitTypeId: "infantry" }, ...ROUND]).state;
    expect(unitsAt(state, REDHOLD)).toHaveLength(2);
    expect(state.cities.c1!.progress).toBe(cost);

    const result = play(state, ROUND);
    expect(result.events.filter((e) => e.type === "productionBlocked" || e.type === "unitProduced")).toEqual([
      { type: "productionBlocked", cause: "no-space", cityId: "c1", unitTypeId: "infantry", needed: 2, free: 0 },
    ]);
    expect(result.state.cities.c1!.progress).toBe(cost);
  });

  it("loses the work in progress when the city is captured", () => {
    let state = play(start, [{ type: "endTurn" }, { type: "setProduction", cityId: "c4", unitTypeId: "infantry" }]).state;
    // Blue collects production at the start of its next turn, then Red moves again.
    state = play(state, [...ROUND, { type: "endTurn" }]).state;
    expect(state.cities.c4!.progress).toBeGreaterThan(0);
    // Red is to move; its cavalry rides into Eastmere.
    state = teleport(state, ["u15"], at(10, 2));
    state = play(state, [{ type: "moveUnit", unitId: "u15", to: at(11, 2) }]).state;
    expect(state.cities.c4).toMatchObject({ ownerId: "p1", producing: null, progress: 0 });
  });
});
