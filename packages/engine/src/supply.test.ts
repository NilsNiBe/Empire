import { describe, expect, it } from "vitest";
import { applyAction, type Action } from "./actions";
import { effectiveAttack } from "./combat";
import { offsetToHex } from "./hex";
import { loadMap } from "./map";
import { createGameState, placeUnit, type GameState, type UnitSpec } from "./state";
import { supplyReport } from "./supply";
import { testRules as rules } from "./testing";

const col = (c: number) => offsetToHex({ col: c, row: 0 });
const ROUND: Action[] = [{ type: "endTurn" }, { type: "endTurn" }];

/** A row of plains with a Red city at col 0 (not a capital: 8 supply, range 5). */
function row(units: readonly UnitSpec[], width = 10): GameState {
  const map = loadMap({ id: "row", name: "Row", width, height: 1, rows: ["C" + ".".repeat(width - 1)], rivers: [] }, rules.terrain);
  let state = createGameState(map, [
    { id: "p1", name: "Red" },
    { id: "p2", name: "Blue" },
  ]);
  state = {
    ...state,
    cities: { c1: { id: "c1", name: "A", ownerId: "p1", hex: col(0), capital: false, provinceSeat: false, governor: false, originalOwnerId: "p1", loyalty: 100, culture: 0, crisisTurns: 0, producing: null, progress: 0 } },
  };
  for (const spec of units) state = placeUnit(state, rules, spec);
  return state;
}

const red = (typeId: string, c: number, currentHp?: number): UnitSpec => ({ ownerId: "p1", typeId, hex: col(c), currentHp });
const blue = (typeId: string, c: number): UnitSpec => ({ ownerId: "p2", typeId, hex: col(c) });

function play(state: GameState, actions: readonly Action[]): GameState {
  return actions.reduce((s, action) => {
    const result = applyAction(s, rules, action);
    if (!result.ok) throw new Error(`Rejected ${action.type}: ${result.rejection.reason}`);
    return result.state;
  }, state);
}

describe("supply (design doc 8)", () => {
  it("reaches units within range of a city and nobody beyond", () => {
    const report = supplyReport(row([red("infantry", 2), red("infantry", 7)]), rules, "p1");
    expect(report).toMatchObject({ pool: 8, demand: 2 });
    expect(report.units).toEqual({
      u1: { need: 1, received: 1, distance: 2, status: "full" },
      u2: { need: 1, received: 0, distance: null, status: "none" },
    });
  });

  it("serves the closest units first when the pool runs short", () => {
    // Three tanks need 9, the city gives 8: the farthest gets 2 of 3 (limited).
    const report = supplyReport(row([red("tank", 3), red("tank", 1), red("tank", 2)]), rules, "p1");
    expect(report.units.u2!.status).toBe("full");
    expect(report.units.u3!.status).toBe("full");
    expect(report.units.u1).toMatchObject({ received: 2, status: "limited" });
  });

  it("is cut off by hexes held by enemy units, not by adjacency", () => {
    expect(supplyReport(row([red("infantry", 3), blue("infantry", 2)]), rules, "p1").units.u1!.status).toBe("none");
    expect(supplyReport(row([red("infantry", 3), blue("infantry", 4)]), rules, "p1").units.u1!.status).toBe("full");
  });

  it("extends through depots built by pioneers", () => {
    const state = row([red("pioneers", 4), red("infantry", 8)]);
    expect(supplyReport(state, rules, "p1").units.u2!.status).toBe("none");
    const result = applyAction(state, rules, { type: "buildDepot", unitId: "u1" });
    if (!result.ok) throw new Error(result.rejection.reason);
    expect(result.events).toEqual([{ type: "depotBuilt", hex: col(4), ownerId: "p1", unitId: "u1" }]);
    expect(supplyReport(result.state, rules, "p1").units.u2).toMatchObject({ distance: 4, status: "full" });
    expect(applyAction(state, rules, { type: "buildDepot", unitId: "u2" })).toMatchObject({
      rejection: { reason: "cannot-build-depot" },
    });
  });

  it("loses a depot when an enemy unit ends its move on it", () => {
    let state = play(row([red("pioneers", 4), blue("cavalry", 6)]), [{ type: "buildDepot", unitId: "u1" }, { type: "endTurn" }]);
    state = { ...state, units: { ...state.units, u1: { ...state.units.u1!, hex: col(3) } } };
    const result = applyAction(state, rules, { type: "moveUnit", unitId: "u2", to: col(4) });
    if (!result.ok) throw new Error(result.rejection.reason);
    expect(result.events).toEqual([{ type: "depotDestroyed", hex: col(4), ownerId: "p1" }]);
    expect(result.state.depots).toEqual({});
  });

  it("updates status and heals at the end of each round", () => {
    const state = play(row([red("infantry", 0, 5), red("infantry", 2, 5), red("infantry", 8, 5)]), ROUND);
    expect(state.units.u1).toMatchObject({ supply: "full", currentHp: 7 }); // in the city: +2
    expect(state.units.u2).toMatchObject({ supply: "full", currentHp: 6 });
    expect(state.units.u3).toMatchObject({ supply: "none", currentHp: 5 });
    // Out of supply: 60 % attack.
    const attack = effectiveAttack(rules, state.units.u3!, state.units.u1!);
    expect(attack.factors).toContainEqual({ kind: "supply", multiplier: 0.6 });
  });

  it("is not recalculated in the middle of a round", () => {
    const state = play(row([red("infantry", 8)]), [{ type: "endTurn" }]);
    expect(state.units.u1!.supply).toBe("full");
  });
});
