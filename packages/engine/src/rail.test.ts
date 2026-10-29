import { describe, expect, it } from "vitest";
import testMap from "@empire/data/maps/test-map.json";
import testScenario from "@empire/data/scenarios/test-scenario.json";
import { applyAction, type Action } from "./actions";
import { offsetToHex, type Hex } from "./hex";
import { loadMap, type MapDefinition } from "./map";
import { railTargets } from "./rail";
import { loadScenario, type ScenarioDefinition } from "./scenario";
import type { GameState } from "./state";
import { testRules as rules } from "./testing";

const mapDef = testMap as unknown as MapDefinition;
const start = loadScenario(testScenario as unknown as ScenarioDefinition, mapDef, rules);
const at = (col: number, row: number) => offsetToHex({ col, row });
/** Red infantry garrisoning Westford, on the western railway. */
const WESTFORD_INFANTRY = "u34";
const REDHOLD = at(2, 1);

function teleport(state: GameState, unitId: string, to: Hex): GameState {
  return { ...state, units: { ...state.units, [unitId]: { ...state.units[unitId]!, hex: to } } };
}

function play(state: GameState, actions: readonly Action[]): GameState {
  return actions.reduce((s, action) => {
    const result = applyAction(s, rules, action);
    if (!result.ok) throw new Error(`Rejected ${action.type}: ${result.rejection.reason}`);
    return result.state;
  }, state);
}

describe("railways (design doc 5.4)", () => {
  it("moves a unit any distance along connected track and uses its turn", () => {
    expect(start.units[WESTFORD_INFANTRY]!.hex).toEqual(at(6, 7));
    const state = play(start, [{ type: "railMove", unitId: WESTFORD_INFANTRY, to: REDHOLD }]);
    expect(state.units[WESTFORD_INFANTRY]).toMatchObject({ hex: REDHOLD, movesLeft: 0 });
    expect(state.railCapacityUsed).toBe(2);
    // No attack in the same turn: no movement points are left.
    expect(applyAction(state, rules, { type: "attack", attackerId: WESTFORD_INFANTRY, targetId: "u16" })).toMatchObject({
      ok: false,
    });
  });

  it("offers every track hex with room as a destination", () => {
    // 8 track hexes: minus its own and the full stack at (3,3).
    expect(railTargets(start, rules, WESTFORD_INFANTRY)).toHaveLength(6);
    expect(railTargets(start, rules, "u15")).toEqual([]);
  });

  it("is blocked by enemy units on the track and needs an unmoved unit on the rail", () => {
    const blocked = teleport(start, "u16", at(4, 4));
    expect(applyAction(blocked, rules, { type: "railMove", unitId: WESTFORD_INFANTRY, to: REDHOLD })).toMatchObject({
      rejection: { reason: "rail-unreachable" },
    });
    expect(applyAction(start, rules, { type: "railMove", unitId: "u15", to: REDHOLD })).toMatchObject({
      rejection: { reason: "not-on-rail" },
    });
    const moved = play(start, [{ type: "moveUnit", unitId: WESTFORD_INFANTRY, to: at(5, 7) }]);
    expect(applyAction(moved, rules, { type: "railMove", unitId: WESTFORD_INFANTRY, to: REDHOLD })).toMatchObject({
      rejection: { reason: "moved-this-turn" },
    });
  });

  it("limits the space moved by rail per turn and resets it for the next player", () => {
    const busy = { ...start, railCapacityUsed: 11 };
    expect(applyAction(busy, rules, { type: "railMove", unitId: WESTFORD_INFANTRY, to: REDHOLD })).toMatchObject({
      rejection: { reason: "rail-capacity", needed: 2, left: 1 },
    });
    expect(play(busy, [{ type: "endTurn" }]).railCapacityUsed).toBe(0);
  });

  it("rejects railways between tiles that are not adjacent", () => {
    expect(() => loadMap({ ...mapDef, railways: [[[0, 0], [2, 0]]] }, rules.terrain)).toThrow(/does not join adjacent tiles/);
  });
});
