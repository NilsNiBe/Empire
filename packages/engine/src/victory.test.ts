import { describe, expect, it } from "vitest";
import testMap from "@empire/data/maps/test-map.json";
import testScenario from "@empire/data/scenarios/test-scenario.json";
import { applyAction, type Action } from "./actions";
import { offsetToHex, type Hex } from "./hex";
import { loadMap, type MapDefinition } from "./map";
import { loadScenario, type ScenarioDefinition } from "./scenario";
import { createGameState, placeUnit, type GameState } from "./state";
import { testRules } from "./testing";

const rules = testRules;
const start = loadScenario(testScenario as unknown as ScenarioDefinition, testMap as unknown as MapDefinition, rules);
const at = (col: number, row: number) => offsetToHex({ col, row });
const BLUECREST = at(13, 7);

function teleport(state: GameState, unitIds: readonly string[], to: Hex): GameState {
  const units = { ...state.units };
  for (const id of unitIds) units[id] = { ...units[id]!, hex: to };
  return { ...state, units };
}

/** Red cavalry u15 stands next to the empty Blue capital. */
function besieged(): GameState {
  return teleport(start, ["u15"], at(13, 6));
}

/** The same, but the capital is Blue's only city and Blue has no settlers. */
function lastStand(): GameState {
  const state = besieged();
  const cities = Object.fromEntries(Object.values(state.cities).map((c) => [c.id, c.id === "c4" ? { ...c, ownerId: "p1" } : c]));
  const units = Object.fromEntries(Object.entries(state.units).filter(([, u]) => u.ownerId === "p1" || u.typeId !== "settlers"));
  return { ...state, cities, units };
}

describe("losing the capital", () => {
  it("moves it to the largest city left, which becomes less loyal", () => {
    const result = applyAction(besieged(), rules, { type: "moveUnit", unitId: "u15", to: BLUECREST });
    if (!result.ok) throw new Error(result.rejection.reason);
    expect(result.events).toEqual([
      { type: "cityCaptured", cityId: "c3", capital: true, previousOwnerId: "p2", newOwnerId: "p1" },
      { type: "capitalMoved", playerId: "p2", cityId: "c4" },
    ]);
    expect(result.state.winnerId).toBeNull();
    expect(result.state.cities.c3).toMatchObject({ ownerId: "p1", capital: false });
    expect(result.state.cities.c4).toMatchObject({ ownerId: "p2", capital: true, loyalty: 100 - rules.stability.loyaltyLostWithCapital });
  });

  it("does not defeat a player with settlers left, who founds a new capital", () => {
    const state = { ...lastStand(), units: besieged().units };
    const taken = applyAction(state, rules, { type: "moveUnit", unitId: "u15", to: BLUECREST });
    if (!taken.ok) throw new Error(taken.rejection.reason);
    expect(taken.state.defeatedPlayerIds).toEqual([]);
    const blue = applyAction(taken.state, rules, { type: "endTurn" });
    if (!blue.ok) throw new Error(blue.rejection.reason);
    const settlers = Object.values(blue.state.units).find((u) => u.ownerId === "p2" && u.typeId === "settlers")!;
    const founded = applyAction(blue.state, rules, { type: "foundCity", unitId: settlers.id, name: "Exile" });
    expect(founded.ok && Object.values(founded.state.cities).find((c) => c.name === "Exile")).toMatchObject({ capital: true });
  });
});

describe("a player in exile", () => {
  it("governs from the first city taken back", () => {
    const base = besieged();
    // Red has lost everything but settlers and cavalry.
    const cities = Object.fromEntries(Object.values(base.cities).map((c) => [c.id, { ...c, ownerId: "p2", capital: c.id === "c4" }]));
    const result = applyAction({ ...base, cities }, rules, { type: "moveUnit", unitId: "u15", to: BLUECREST });
    expect(result.ok && result.state.cities.c3).toMatchObject({ ownerId: "p1", capital: true });
  });
});

describe("victory by capturing the last enemy city (design doc 10.8)", () => {
  it("defeats the owner and ends the game", () => {
    const result = applyAction(lastStand(), rules, { type: "moveUnit", unitId: "u15", to: BLUECREST });
    if (!result.ok) throw new Error(result.rejection.reason);
    expect(result.events).toEqual([
      { type: "cityCaptured", cityId: "c3", capital: true, previousOwnerId: "p2", newOwnerId: "p1" },
      { type: "playerDefeated", playerId: "p2", byPlayerId: "p1" },
      { type: "gameWon", winnerId: "p1", condition: "conquest" },
    ]);
    const state = result.state;
    expect(state).toMatchObject({ winnerId: "p1", defeatedPlayerIds: ["p2"] });
    // The defeated side leaves the map.
    expect(Object.values(state.units).every((u) => u.ownerId === "p1")).toBe(true);
    expect(Object.values(state.cities).map((c) => c.ownerId)).toEqual(["p1", "p1", "p1", "p1"]);
    expect(state.cities.c3!.capital).toBe(false);
  });

  it("accepts no actions after the game is won", () => {
    const won = applyAction(lastStand(), rules, { type: "moveUnit", unitId: "u15", to: BLUECREST });
    if (!won.ok) throw new Error(won.rejection.reason);
    expect(applyAction(won.state, rules, { type: "endTurn" })).toEqual({ ok: false, rejection: { ok: false, reason: "game-over" } });
  });

  it("does not end the game for a captured ordinary city", () => {
    const state = teleport(start, ["u15"], at(10, 2));
    const result = applyAction(state, rules, { type: "moveUnit", unitId: "u15", to: at(11, 2) });
    expect(result.ok && result.state.winnerId).toBe(null);
  });
});

describe("elimination", () => {
  const players = [
    { id: "p1", name: "Red" },
    { id: "p2", name: "Blue" },
    { id: "p3", name: "Green" },
  ];
  const col = (c: number) => offsetToHex({ col: c, row: 0 });

  function setup(): GameState {
    const map = loadMap({ id: "row", name: "Row", width: 8, height: 1, rows: ["........"], rivers: [] }, rules.terrain);
    let state = createGameState(map, players, 7);
    state = placeUnit(state, rules, { ownerId: "p1", typeId: "heavy_tank", hex: col(0) }); // u1
    state = placeUnit(state, rules, { ownerId: "p2", typeId: "settlers", hex: col(1), currentHp: 1 }); // u2
    state = placeUnit(state, rules, { ownerId: "p3", typeId: "settlers", hex: col(7) }); // u3
    return state;
  }

  it("defeats a player without cities who loses the last settlers, and skips their turns", () => {
    const result = applyAction(setup(), rules, { type: "attack", attackerId: "u1", targetId: "u2" });
    if (!result.ok) throw new Error(result.rejection.reason);
    expect(result.events.filter((e) => e.type !== "combat" && e.type !== "unitPromoted")).toEqual([{ type: "playerDefeated", playerId: "p2", byPlayerId: "p1" }]);
    expect(result.state.winnerId).toBe(null);

    // Blue (p2) is skipped: Red hands over to Green, Green back to Red in the next turn.
    const end: Action = { type: "endTurn" };
    const green = applyAction(result.state, rules, end);
    if (!green.ok) throw new Error(green.rejection.reason);
    expect(green.state).toMatchObject({ currentPlayerId: "p3", turn: 1 });
    const red = applyAction(green.state, rules, end);
    expect(red.ok && red.state).toMatchObject({ currentPlayerId: "p1", turn: 2 });
  });
});
