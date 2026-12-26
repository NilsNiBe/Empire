import { describe, expect, it } from "vitest";
import twinRiversMap from "@empire/data/maps/twin-rivers.json";
import twinRiversScenario from "@empire/data/scenarios/twin-rivers.json";
import { applyAction, type Action } from "./actions";
import { repairSite, sabotageAction } from "./aiRail";
import { hexKey, offsetToHex, type Hex } from "./hex";
import { planRailProject } from "./infrastructure";
import type { MapDefinition } from "./map";
import { citiesLinkedToCapital, railNetwork, railTargets } from "./rail";
import { loadScenario, type ScenarioDefinition } from "./scenario";
import { placeUnit, type GameState } from "./state";
import { supplyNetwork, supplyPool } from "./supply";
import { testRules as rules } from "./testing";

const at = (col: number, row: number) => offsetToHex({ col, row });
/** Twin Rivers: Redhold (2,1) – Westford (5,4) by rail over (3,2), (3,3), (4,4); no units. */
const loaded = loadScenario(twinRiversScenario as unknown as ScenarioDefinition, twinRiversMap as unknown as MapDefinition, rules);
const start: GameState = { ...loaded, units: {} };
const LINE = at(3, 3);

const put = (state: GameState, ownerId: string, typeId: string, hex: Hex) => placeUnit(state, rules, { ownerId, typeId, hex });
const lastUnit = (state: GameState) => `u${state.nextUnitId - 1}`;

function act(state: GameState, action: Action) {
  const result = applyAction(state, rules, action);
  if (!result.ok) throw new Error(`${action.type}: ${result.rejection.reason}`);
  return result;
}
const reason = (state: GameState, action: Action) => {
  const result = applyAction(state, rules, action);
  return result.ok ? null : result.rejection.reason;
};
const blueTurn = (state: GameState): GameState => ({ ...state, currentPlayerId: "p2" });

/** Blue cavalry has torn up the line at (3,3) and left. */
function cutLine(): GameState {
  const raider = put(start, "p2", "cavalry", LINE);
  const { state } = act(blueTurn(raider), { type: "sabotageRail", unitId: lastUnit(raider) });
  return { ...state, units: {}, currentPlayerId: "p1" };
}

describe("rail supply", () => {
  it("adds supply for every city joined to the capital and loses it when the line is cut", () => {
    expect(citiesLinkedToCapital(start, "p1")).toEqual(["c2"]);
    const linked = supplyPool(start, rules, "p1");
    expect(citiesLinkedToCapital(cutLine(), "p1")).toEqual([]);
    expect(supplyPool(cutLine(), rules, "p1")).toBe(linked - rules.supply.railLinkSupply);
  });

  it("carries supply along a line to a distant depot", () => {
    // A line from Westford eastwards to a depot at (12,4), beyond the reach of any city.
    const depot = at(12, 4);
    const railway = Object.fromEntries(
      Array.from({ length: 7 }, (_, i) => [[hexKey(at(5 + i, 4)), hexKey(at(6 + i, 4))].sort().join("|"), true as const]),
    );
    const far = { ...start, depots: { [hexKey(depot)]: "p1" } };
    expect(supplyNetwork(far, rules, "p1").has(hexKey(depot))).toBe(false);
    const joined = { ...far, map: { ...far.map, railEdges: { ...far.map.railEdges, ...railway } } };
    expect(supplyNetwork(joined, rules, "p1").get(hexKey(depot))).toBe(0);
    // Lines can be ordered up to an own depot, not to the enemy's.
    expect(planRailProject(far, rules, "c2", hexKey(depot))).toMatchObject({ goldCost: expect.any(Number) });
    expect(planRailProject(blueTurn(far), rules, "c3", hexKey(depot))).toMatchObject({ reason: "not-your-city" });
  });
});

describe("track belongs to whoever holds its cities", () => {
  it("lets only the owner ride and stops before foreign cities", () => {
    const red = put(start, "p1", "infantry", LINE);
    expect(railTargets(red, rules, lastUnit(red)).length).toBeGreaterThan(0);
    const blue = put(start, "p2", "infantry", LINE);
    expect(reason(blueTurn(blue), { type: "railMove", unitId: lastUnit(blue), to: at(3, 2) })).toBe("rail-not-yours");
    // With Westford in Blue's hands each side has its part of the line up to the other's city.
    const split = { ...start, cities: { ...start.cities, c2: { ...start.cities.c2!, ownerId: "p2" } } };
    expect(railNetwork(split, "p1").has(hexKey(start.cities.c2!.hex))).toBe(false);
    expect(railNetwork(split, "p2").has(hexKey(LINE))).toBe(true);
  });
});

describe("sabotage and repair", () => {
  it("tears up the track under a fighting unit and uses its turn", () => {
    const raider = put(start, "p2", "cavalry", LINE);
    const { state, events } = act(blueTurn(raider), { type: "sabotageRail", unitId: lastUnit(raider) });
    expect(events).toEqual([{ type: "railSabotaged", hex: LINE, unitId: lastUnit(raider), playerId: "p2", segments: 2 }]);
    expect(state.units[lastUnit(raider)]!.movesLeft).toBe(0);
    expect(railNetwork(state, "p1").has(hexKey(LINE))).toBe(false);
  });

  it("explains what is not possible", () => {
    const settlers = put(start, "p1", "settlers", LINE);
    expect(reason(settlers, { type: "sabotageRail", unitId: lastUnit(settlers) })).toBe("cannot-sabotage");
    const inCity = put(start, "p1", "infantry", at(5, 4));
    expect(reason(inCity, { type: "sabotageRail", unitId: lastUnit(inCity) })).toBe("track-in-city");
    const nowhere = put(start, "p1", "infantry", at(8, 8));
    expect(reason(nowhere, { type: "sabotageRail", unitId: lastUnit(nowhere) })).toBe("no-track");
    const pioneers = put(start, "p1", "pioneers", LINE);
    expect(reason(pioneers, { type: "repairRail", unitId: lastUnit(pioneers) })).toBe("track-intact");
    const peace = { ...blueTurn(put(start, "p2", "cavalry", LINE)), diplomacy: { "p1|p2": { status: "peace" as const, since: 1, partnership: false } } };
    expect(reason(peace, { type: "sabotageRail", unitId: lastUnit(peace) })).toBe("at-peace");
  });

  it("is repaired by pioneers for free, or by a railway project for gold", () => {
    const pioneers = put(cutLine(), "p1", "pioneers", LINE);
    const { state, events } = act(pioneers, { type: "repairRail", unitId: lastUnit(pioneers) });
    expect(events).toMatchObject([{ type: "railRepaired", segments: 2 }]);
    expect(state.brokenRails).toEqual({});
    expect(citiesLinkedToCapital(state, "p1")).toEqual(["c2"]);

    const plan = planRailProject(cutLine(), rules, "c1", "c2");
    if ("reason" in plan) throw new Error(plan.reason);
    let project = act({ ...cutLine(), treasury: { p1: 100, p2: 0 } }, { type: "startRailProject", fromCityId: "c1", toCityId: "c2" }).state;
    for (let i = 0; i < 2 * plan.turns; i++) project = act(project, { type: "endTurn" }).state;
    expect(citiesLinkedToCapital(project, "p1")).toEqual(["c2"]);
  });
});

describe("AI and railways", () => {
  it("rides out to cut a line, tears it up, and leaves it alone afterwards", () => {
    let state = blueTurn(put(start, "p2", "cavalry", at(5, 2)));
    const id = lastUnit(state);
    const ride = sabotageAction(state, rules, state.units[id]!);
    expect(ride).toMatchObject({ type: "moveUnit" });
    state = act(state, ride!).state;
    const cut = sabotageAction(state, rules, state.units[id]!);
    expect(cut).toEqual({ type: "sabotageRail", unitId: id });
    state = act(state, cut!).state;
    expect(sabotageAction({ ...state, units: { [id]: { ...state.units[id]!, movesLeft: 5 } } }, rules, { ...state.units[id]!, movesLeft: 5 })).toBeNull();
  });

  it("sends pioneers to the torn-up track unless enemies are there", () => {
    const state = put(cutLine(), "p1", "pioneers", at(2, 1));
    expect(repairSite(state, state.units[lastUnit(state)]!)).not.toBeNull();
    expect(repairSite(start, state.units[lastUnit(state)]!)).toBeNull();
    const guarded = put(state, "p2", "cavalry", LINE);
    expect(repairSite(guarded, state.units[lastUnit(state)]!)).toBeNull();
  });
});
