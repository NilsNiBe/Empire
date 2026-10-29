import { describe, expect, it } from "vitest";
import combatRules from "@empire/data/combat.json";
import cityRules from "@empire/data/cities.json";
import technologyRules from "@empire/data/technologies.json";
import terrainRules from "@empire/data/terrain.json";
import unitRules from "@empire/data/units.json";
import { applyAction, type Action } from "./actions";
import { offsetToHex } from "./hex";
import { loadMap } from "./map";
import { createGameState, placeUnit, type GameRules, type GameState } from "./state";

const rules: GameRules = { terrain: terrainRules, units: unitRules, combat: combatRules, cities: cityRules, technologies: technologyRules };
const players = [
  { id: "p1", name: "Red" },
  { id: "p2", name: "Blue" },
];
const col = (c: number) => offsetToHex({ col: c, row: 0 });

function setup(): GameState {
  const map = loadMap({ id: "row", name: "Row", width: 8, height: 1, rows: ["........"], rivers: [] }, rules.terrain);
  let state = createGameState(map, players);
  state = placeUnit(state, rules, { ownerId: "p1", typeId: "infantry", hex: col(0) }); // u1
  state = placeUnit(state, rules, { ownerId: "p2", typeId: "infantry", hex: col(7) }); // u2
  return state;
}

function act(state: GameState, action: Action): GameState {
  const result = applyAction(state, rules, action);
  if (!result.ok) throw new Error(`Rejected: ${result.rejection.reason}`);
  return result.state;
}

describe("turn order", () => {
  it("starts with the first player in turn 1", () => {
    expect(setup()).toMatchObject({ turn: 1, currentPlayerId: "p1" });
  });

  it("alternates players and advances the turn after the last player", () => {
    let state = act(setup(), { type: "endTurn" });
    expect(state).toMatchObject({ turn: 1, currentPlayerId: "p2" });
    state = act(state, { type: "endTurn" });
    expect(state).toMatchObject({ turn: 2, currentPlayerId: "p1" });
  });

  it("refreshes movement points only for the player whose turn starts", () => {
    let state = act(setup(), { type: "moveUnit", unitId: "u1", to: col(2) });
    expect(state.units.u1!.movesLeft).toBe(1);

    state = act(state, { type: "endTurn" }); // Blue's turn
    expect(state.units.u1!.movesLeft).toBe(1);
    state = act(state, { type: "moveUnit", unitId: "u2", to: col(5) });

    state = act(state, { type: "endTurn" }); // Red's turn again
    expect(state.units.u1!.movesLeft).toBe(3);
    expect(state.units.u2!.movesLeft).toBe(1);
  });

  it("rejects moving units of another player", () => {
    const result = applyAction(setup(), rules, { type: "moveUnit", unitId: "u2", to: col(6) });
    expect(result).toEqual({ ok: false, rejection: { ok: false, reason: "not-your-unit" } });
  });

  it("requires at least one player", () => {
    const map = loadMap({ id: "x", name: "X", width: 1, height: 1, rows: ["."], rivers: [] }, rules.terrain);
    expect(() => createGameState(map, [])).toThrow(/at least one player/);
  });
});
