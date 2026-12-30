import { describe, expect, it } from "vitest";
import testMap from "@empire/data/maps/test-map.json";
import testScenario from "@empire/data/scenarios/test-scenario.json";
import { applyAction, type GameEvent } from "./actions";
import { addCity, newCity } from "./cities";
import { nextAiAction } from "./ai";
import { offsetToHex, type Hex } from "./hex";
import { loadMap, type MapDefinition } from "./map";
import { loadScenario, type ScenarioDefinition } from "./scenario";
import { createGameState, placeUnit, setController, unitsAt, usedSpace, type GameState } from "./state";
import { getUnitType } from "./units";
import { testRules } from "./testing";

const rules = testRules;
const start = loadScenario(testScenario as unknown as ScenarioDefinition, testMap as unknown as MapDefinition, rules);
const at = (col: number, row: number) => offsetToHex({ col, row });

/** Lets the AI play the current player's whole turn; fails on rejected actions or endless turns. */
function aiTurn(state: GameState): { state: GameState; events: GameEvent[]; actions: number } {
  const events: GameEvent[] = [];
  const player = state.currentPlayerId;
  for (let actions = 1; actions <= 500; actions++) {
    const action = nextAiAction(state, rules);
    const result = applyAction(state, rules, action);
    if (!result.ok) throw new Error(`AI action ${JSON.stringify(action)} rejected: ${result.rejection.reason}`);
    state = result.state;
    events.push(...result.events);
    if (action.type === "endTurn" || state.winnerId !== null || state.currentPlayerId !== player) {
      return { state, events, actions };
    }
  }
  throw new Error("AI turn did not end");
}

function checkInvariants(state: GameState): void {
  const hexes = new Map<string, Hex>(Object.values(state.units).map((u) => [`${u.hex.q},${u.hex.r}`, u.hex]));
  for (const h of hexes.values()) {
    expect(usedSpace(state, rules, h)).toBeLessThanOrEqual(rules.units.hexCapacity);
    expect(new Set(unitsAt(state, h).map((u) => u.ownerId)).size).toBe(1);
  }
  for (const unit of Object.values(state.units)) {
    expect(unit.currentHp).toBeGreaterThan(0);
    expect(unit.currentHp).toBeLessThanOrEqual(getUnitType(rules.units, unit.typeId).maxHp);
    expect(unit.movesLeft).toBeGreaterThanOrEqual(0);
  }
}

describe("AI opponent", () => {
  it("first chooses research and production for idle cities", () => {
    const blue = applyAction(start, rules, { type: "endTurn" });
    if (!blue.ok) throw new Error();
    expect(nextAiAction(blue.state, rules)).toMatchObject({ type: "setResearch" });
    const { state } = aiTurn(blue.state);
    expect(state.currentPlayerId).toBe("p1");
    expect(Object.values(state.cities).filter((c) => c.ownerId === "p2").every((c) => c.producing !== null)).toBe(true);
  });

  it("takes an undefended city in reach", () => {
    const map = loadMap({ id: "m", name: "M", width: 6, height: 1, rows: ["..C.C."], rivers: [] }, rules.terrain);
    let state = createGameState(map, [
      { id: "p1", name: "Red" },
      { id: "p2", name: "Blue" },
    ]);
    state = {
      ...state,
      cities: {
        c1: { ...newCity({ id: "c1", name: "A", ownerId: "p1", hex: at(2, 0), capital: false, population: 1, producing: "infantry" }), progress: 5 },
        c2: newCity({ id: "c2", name: "B", ownerId: "p2", hex: at(4, 0), capital: false, population: 1, producing: "infantry" }),
      },
      research: { p1: { known: [], current: "ballistics", progress: 0 } },
    };
    state = placeUnit(state, rules, { ownerId: "p1", typeId: "cavalry", hex: at(0, 0) });
    state = placeUnit(state, rules, { ownerId: "p1", typeId: "infantry", hex: at(2, 0) });
    expect(nextAiAction(state, rules)).toEqual({ type: "moveUnit", unitId: "u1", to: at(4, 0) });
  });

  it("attacks a weak neighbor but not a strong one", () => {
    const map = loadMap({ id: "m", name: "M", width: 4, height: 1, rows: ["...."], rivers: [] }, rules.terrain);
    let state = createGameState(map, [
      { id: "p1", name: "Red" },
      { id: "p2", name: "Blue" },
    ]);
    state = { ...state, research: { p1: { known: [], current: "ballistics", progress: 0 } } };
    state = placeUnit(state, rules, { ownerId: "p1", typeId: "infantry", hex: at(1, 0) }); // u1
    state = placeUnit(state, rules, { ownerId: "p2", typeId: "infantry", hex: at(2, 0), currentHp: 2 }); // u2
    expect(nextAiAction(state, rules)).toEqual({ type: "attack", attackerId: "u1", targetId: "u2" });

    const strong = placeUnit({ ...state, units: { u1: state.units.u1! } }, rules, {
      ownerId: "p2",
      typeId: "heavy_tank",
      hex: at(2, 0),
    });
    expect(nextAiAction(strong, rules)).not.toMatchObject({ type: "attack" });
  });

  it("leads settlers around land they can never enter", () => {
    // The straight way east is blocked by mountains, which cost more than settlers can ever pay.
    const map = loadMap({ id: "m", name: "M", width: 9, height: 3, rows: ["C.m......", "..m......", "........."], rivers: [] }, rules.terrain);
    let state = createGameState(map, [{ id: "p1", name: "Red" }, { id: "p2", name: "Blue" }]);
    state = addCity(state, rules, newCity({ id: "c1", name: "A", ownerId: "p1", hex: at(0, 0), capital: true, population: 3 }));
    state = setController(placeUnit(state, rules, { ownerId: "p1", typeId: "settlers", hex: at(1, 0) }), "p1", "ai");
    for (let i = 0; i < 60 && Object.keys(state.cities).length < 2; i++) {
      const result = applyAction(state, rules, state.currentPlayerId === "p1" ? nextAiAction(state, rules) : { type: "endTurn" });
      if (!result.ok) throw new Error(result.rejection.reason);
      state = result.state;
    }
    expect(Object.keys(state.cities)).toHaveLength(2);
  });

  it("plays whole games against itself without breaking any rule", () => {
    let state = start;
    let longestTurn = 0;
    for (let turn = 0; turn < 120 && state.winnerId === null; turn++) {
      const result = aiTurn(state);
      state = result.state;
      longestTurn = Math.max(longestTurn, result.actions);
      checkInvariants(state);
    }
    expect(longestTurn).toBeLessThan(500);
    // The game makes progress: cities were founded or units produced.
    expect(state.nextUnitId).toBeGreaterThan(start.nextUnitId);
  }, 30_000);
});
