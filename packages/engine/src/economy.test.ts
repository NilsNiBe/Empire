import { describe, expect, it } from "vitest";
import testMap from "@empire/data/maps/test-map.json";
import testScenario from "@empire/data/scenarios/test-scenario.json";
import { applyAction, type Action } from "./actions";
import { buyCost, playerBudget, treasury } from "./economy";
import { offsetToHex } from "./hex";
import type { MapDefinition } from "./map";
import { loadScenario, type ScenarioDefinition } from "./scenario";
import { unitsAt, type GameState } from "./state";
import { testRules as rules } from "./testing";
import { getUnitType } from "./units";

const start = loadScenario(testScenario as unknown as ScenarioDefinition, testMap as unknown as MapDefinition, rules);
const at = (col: number, row: number) => offsetToHex({ col, row });

function play(state: GameState, actions: readonly Action[]): GameState {
  return actions.reduce((s, action) => {
    const result = applyAction(s, rules, action);
    if (!result.ok) throw new Error(`Rejected ${action.type}: ${result.rejection.reason}`);
    return result.state;
  }, state);
}

const INFANTRY_PRICE = getUnitType(rules.units, "infantry").productionCost * rules.economy.goldPerProductionPoint;

describe("treasury and administration (design doc 10.1)", () => {
  it("starts every player with the starting gold", () => {
    expect(treasury(start, "p1")).toBe(20);
    expect(treasury(start, "p2")).toBe(20);
  });

  it("charges more administration for cities far from a center", () => {
    // Redhold (capital, center) and Westford, 7 hexes away: 1 + floor(7 / 4) = 2.
    expect(playerBudget(start, rules, "p1")).toEqual({
      cities: [
        { cityId: "c1", income: 6, admin: 1, centerDistance: 0, seatUpkeep: 0, buildingUpkeep: 0, net: 5 },
        { cityId: "c2", income: 3, admin: 2, centerDistance: 7, seatUpkeep: 0, buildingUpkeep: 0, net: 1 },
      ],
      net: 6,
    });
  });

  it("lets a province seat cut administration at a price", () => {
    const seated = play(start, [{ type: "setProvinceSeat", cityId: "c2", seat: true }]);
    expect(playerBudget(seated, rules, "p1").cities[1]).toEqual({
      cityId: "c2",
      income: 3,
      admin: 1,
      centerDistance: 0,
      seatUpkeep: 2,
      buildingUpkeep: 0,
      net: 0,
    });
    expect(applyAction(start, rules, { type: "setProvinceSeat", cityId: "c1", seat: true })).toMatchObject({
      rejection: { reason: "capital-is-seat" },
    });
  });

  it("adds the net income at the start of the player's turn", () => {
    // Nobody collects anything before the very first turn, so moving second is no advantage.
    const blue = play(start, [{ type: "endTurn" }]);
    expect([treasury(blue, "p1"), treasury(blue, "p2")]).toEqual([20, 20]);
    const red = play(blue, [{ type: "endTurn" }]);
    expect(treasury(red, "p1")).toBe(20 + playerBudget(start, rules, "p1").net);
    expect(treasury(red, "p2")).toBe(20);
  });

  it("buys the rest of a unit, which appears at the start of the next turn", () => {
    let state = play(start, [{ type: "setProduction", cityId: "c1", unitTypeId: "infantry" }]);
    state = { ...state, treasury: { ...state.treasury, p1: INFANTRY_PRICE + 8 } };
    expect(buyCost(rules, state.cities.c1!)).toBe(INFANTRY_PRICE);
    state = play(state, [{ type: "buyUnit", cityId: "c1" }]);
    expect(treasury(state, "p1")).toBe(8);
    state = play(state, [{ type: "endTurn" }, { type: "endTurn" }]);
    expect(unitsAt(state, at(2, 1)).map((u) => u.typeId)).toEqual(["infantry"]);
    expect(applyAction(state, rules, { type: "buyUnit", cityId: "c2" })).toMatchObject({ rejection: { reason: "nothing-to-buy" } });
  });

  it("refuses purchases beyond the treasury", () => {
    const poor = { ...start, treasury: { ...start.treasury, p1: 5 } };
    const state = play(poor, [{ type: "setProduction", cityId: "c2", unitTypeId: "infantry" }]);
    expect(applyAction(state, rules, { type: "buyUnit", cityId: "c2" })).toEqual({
      ok: false,
      rejection: { ok: false, reason: "not-enough-gold", cost: INFANTRY_PRICE, gold: 5 },
    });
  });
});
