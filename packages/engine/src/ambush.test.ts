import { describe, expect, it } from "vitest";
import { applyAction, type Action } from "./actions";
import { nextAiAction } from "./ai";
import { offsetToHex } from "./hex";
import { loadMap } from "./map";
import { createGameState, placeUnit, type GameState } from "./state";
import { testRules as rules } from "./testing";

const col = (c: number) => offsetToHex({ col: c, row: 0 });

/** Single-row map with units as [type, column]. */
function row(terrain: string, red: [string, number][], blue: [string, number][]): GameState {
  const map = loadMap({ id: "row", name: "Row", width: terrain.length, height: 1, rows: [terrain], rivers: [] }, rules.terrain);
  let state = createGameState(map, [
    { id: "p1", name: "Red" },
    { id: "p2", name: "Blue" },
  ]);
  for (const [typeId, c] of red) state = placeUnit(state, rules, { ownerId: "p1", typeId, hex: col(c) });
  for (const [typeId, c] of blue) state = placeUnit(state, rules, { ownerId: "p2", typeId, hex: col(c) });
  return state;
}

function act(state: GameState, action: Action) {
  const result = applyAction(state, rules, action);
  if (!result.ok) throw new Error(result.rejection.reason);
  return result;
}

describe("marching into the fog of war", () => {
  it("stops before hidden enemies and ends the unit's movement", () => {
    // Tanks see 2 hexes and move 5; the enemy stands 4 hexes away.
    const { state, events } = act(row("........", [["tank", 0]], [["infantry", 4]]), { type: "moveUnit", unitId: "u1", to: col(5) });
    expect(state.units.u1).toMatchObject({ hex: col(3), movesLeft: 0 });
    expect(events).toEqual([{ type: "moveInterrupted", unitId: "u1", hex: col(3), enemyHex: col(4) }]);
  });

  it("treats a hidden enemy on the destination the same way", () => {
    const { state } = act(row("........", [["tank", 0]], [["infantry", 4]]), { type: "moveUnit", unitId: "u1", to: col(4) });
    expect(state.units.u1!.hex).toEqual(col(3));
  });

  it("still refuses to march into enemies in sight", () => {
    const result = applyAction(row("........", [["tank", 0]], [["infantry", 2]]), rules, { type: "moveUnit", unitId: "u1", to: col(2) });
    expect(result).toMatchObject({ ok: false, rejection: { reason: "enemy-occupied" } });
  });

  it("never overfills a hex when a whole group is stopped", () => {
    // Blind units; column 4 has room for only one more tank, so the second one stops further back.
    const blindest = { ...rules, units: { ...rules.units, unitTypes: rules.units.unitTypes.map((t) => ({ ...t, sight: 0 })) } };
    const crowded = row("........", [["tank", 0], ["tank", 0], ["tank", 4], ["tank", 4]], [["infantry", 5]]);
    const stopped = applyAction(crowded, blindest, { type: "moveGroup", unitIds: ["u1", "u2"], to: col(5) });
    if (!stopped.ok) throw new Error(stopped.rejection.reason);
    expect(stopped.state.units.u1!.hex).toEqual(col(4));
    expect(stopped.state.units.u2!.hex).toEqual(col(3));
  });
});

describe("the AI under the fog of war", () => {
  it("decides the same whether or not an unseen enemy unit stands far away", () => {
    const seen: [string, number][] = [["infantry", 11]];
    const without = nextAiAction(row("............", [["tank", 0]], seen), rules);
    const moved = nextAiAction(row("............", [["tank", 0]], [["infantry", 8]]), rules);
    expect(moved).toEqual(without);
  });
});
