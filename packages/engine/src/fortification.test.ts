import { describe, expect, it } from "vitest";
import combatRules from "@empire/data/combat.json";
import cityRules from "@empire/data/cities.json";
import technologyRules from "@empire/data/technologies.json";
import terrainRules from "@empire/data/terrain.json";
import unitRules from "@empire/data/units.json";
import testMap from "@empire/data/maps/test-map.json";
import testScenario from "@empire/data/scenarios/test-scenario.json";
import { applyAction, type Action } from "./actions";
import { effectiveDefense } from "./combat";
import { fortificationLevel } from "./fortification";
import { offsetToHex } from "./hex";
import { loadMap, type MapDefinition } from "./map";
import { loadScenario, type ScenarioDefinition } from "./scenario";
import { createGameState, placeUnit, type GameRules, type GameState } from "./state";

const rules: GameRules = {
  terrain: terrainRules,
  units: unitRules,
  combat: combatRules,
  cities: cityRules,
  technologies: technologyRules,
};
const scenario = testScenario as unknown as ScenarioDefinition;
const mapDef = testMap as unknown as MapDefinition;
const start = loadScenario(scenario, mapDef, rules);
const at = (col: number, row: number) => offsetToHex({ col, row });
const col = (c: number) => at(c, 0);
const ROUND: Action[] = [{ type: "endTurn" }, { type: "endTurn" }];

function play(state: GameState, actions: readonly Action[]): GameState {
  return actions.reduce((s, action) => {
    const result = applyAction(s, rules, action);
    if (!result.ok) throw new Error(`Rejected ${action.type}: ${result.rejection.reason}`);
    return result.state;
  }, state);
}

const factor = (state: GameState, unitId: string, kind: string) =>
  effectiveDefense(state, rules, state.units[unitId]!).factors.find((f) => f.kind === kind)?.multiplier;

describe("fortifications (design doc 9)", () => {
  it("starts with the scenario's fortified capitals", () => {
    expect(fortificationLevel(start, at(2, 1))).toBe(1);
    expect(fortificationLevel(start, at(13, 7))).toBe(1);
    expect(() =>
      loadScenario({ ...scenario, fortifications: [{ at: [0, 0], level: 4 }] }, mapDef, rules),
    ).toThrow(/Invalid fortification level 4/);
  });

  it("lets pioneers dig in one level per turn up to the maximum", () => {
    // Red pioneers u14 at (5,1).
    const first = applyAction(start, rules, { type: "fortify", unitId: "u14" });
    if (!first.ok) throw new Error(first.rejection.reason);
    expect(first.events).toEqual([{ type: "fortificationChanged", hex: at(5, 1), level: 1, unitId: "u14" }]);
    expect(first.state.units.u14!.movesLeft).toBe(0);
    expect(applyAction(first.state, rules, { type: "fortify", unitId: "u14" })).toMatchObject({
      rejection: { reason: "not-enough-moves" },
    });

    const fort = { type: "fortify", unitId: "u14" } as const;
    const full = play(first.state, [...ROUND, fort, ...ROUND, fort]);
    expect(fortificationLevel(full, at(5, 1))).toBe(3);
    expect(applyAction(play(full, ROUND), rules, fort)).toMatchObject({ rejection: { reason: "max-fortification" } });
    // The tank on the same hex profits: 3 levels = +45 %.
    expect(factor(full, "u13", "fortification")).toBe(1.45);
  });

  it("only lets pioneers fortify", () => {
    expect(applyAction(start, rules, { type: "fortify", unitId: "u1" })).toMatchObject({ rejection: { reason: "cannot-fortify" } });
  });
});

describe("holding position (design doc 5.2)", () => {
  it("gives +20 % defense until the unit moves", () => {
    const held = play(start, [{ type: "holdPosition", unitId: "u15" }]);
    expect(held.units.u15).toMatchObject({ holding: true, movesLeft: 0 });
    expect(factor(held, "u15", "position")).toBe(1.2);

    const moved = play(held, [...ROUND, { type: "moveUnit", unitId: "u15", to: at(7, 4) }]);
    expect(moved.units.u15!.holding).toBe(false);
    expect(factor(moved, "u15", "position")).toBe(1);
  });

  it("is only possible before moving", () => {
    const moved = play(start, [{ type: "moveUnit", unitId: "u15", to: at(7, 4) }]);
    expect(applyAction(moved, rules, { type: "holdPosition", unitId: "u15" })).toMatchObject({
      rejection: { reason: "moved-this-turn" },
    });
  });
});

describe("shelling fortifications (design doc 7.2)", () => {
  function battery(): GameState {
    const map = loadMap({ id: "row", name: "Row", width: 5, height: 1, rows: ["....."], rivers: [] }, rules.terrain);
    let state = createGameState(map, [
      { id: "p1", name: "Red" },
      { id: "p2", name: "Blue" },
    ]);
    state = placeUnit(state, rules, { ownerId: "p1", typeId: "artillery", hex: col(0) });
    state = placeUnit(state, rules, { ownerId: "p2", typeId: "infantry", hex: col(2) });
    return { ...state, fortifications: { "2,0": 2 } };
  }

  it("lowers the fortification level by one", () => {
    const result = applyAction(battery(), rules, { type: "shellFortification", unitId: "u1", hex: col(2) });
    if (!result.ok) throw new Error(result.rejection.reason);
    expect(fortificationLevel(result.state, col(2))).toBe(1);
    expect(result.state.units.u1!.movesLeft).toBe(0);
  });

  it("needs a fortified hex in range", () => {
    expect(applyAction(battery(), rules, { type: "shellFortification", unitId: "u1", hex: col(1) })).toMatchObject({
      rejection: { reason: "not-fortified" },
    });
    const far = { ...battery(), fortifications: { "4,0": 1 } };
    expect(applyAction(far, rules, { type: "shellFortification", unitId: "u1", hex: col(4) })).toMatchObject({
      rejection: { reason: "out-of-range" },
    });
  });
});
