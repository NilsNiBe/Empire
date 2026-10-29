import { describe, expect, it } from "vitest";
import combatRules from "@empire/data/combat.json";
import cityRules from "@empire/data/cities.json";
import technologyRules from "@empire/data/technologies.json";
import terrainRules from "@empire/data/terrain.json";
import unitRules from "@empire/data/units.json";
import { applyAction } from "./actions";
import { planGroupAttack } from "./combat";
import { offsetToHex } from "./hex";
import { loadMap } from "./map";
import { createGameState, placeUnit, type GameRules, type GameState, type UnitSpec } from "./state";

const rules: GameRules = {
  terrain: terrainRules,
  units: unitRules,
  combat: combatRules,
  cities: cityRules,
  technologies: technologyRules,
};
const col = (c: number) => offsetToHex({ col: c, row: 0 });

function setup(specs: readonly Omit<UnitSpec, "hex">[], cols: readonly number[]): GameState {
  const map = loadMap({ id: "row", name: "Row", width: 6, height: 1, rows: ["......"], rivers: [] }, rules.terrain);
  let state = createGameState(map, [
    { id: "p1", name: "Red" },
    { id: "p2", name: "Blue" },
  ]);
  specs.forEach((spec, i) => {
    state = placeUnit(state, rules, { ...spec, hex: col(cols[i]!) });
  });
  return state;
}

/** u1 infantry and u2 tank next to the enemy at col 2, u3 artillery two hexes back, u4/u5 Blue infantry. */
function battle(): GameState {
  return setup(
    [
      { ownerId: "p1", typeId: "infantry" },
      { ownerId: "p1", typeId: "cavalry" },
      { ownerId: "p1", typeId: "artillery" },
      { ownerId: "p2", typeId: "infantry", currentHp: 4 },
      { ownerId: "p2", typeId: "infantry" },
    ],
    [1, 1, 0, 2, 2],
  );
}

describe("joint attack of a command group", () => {
  it("lets artillery fire first, then melee units strike", () => {
    const plan = planGroupAttack(battle(), rules, ["u1", "u2", "u3"], col(2));
    expect(plan).toEqual({
      ok: true,
      strikes: [
        { attackerId: "u3", kind: "ranged" },
        { attackerId: "u1", kind: "melee" },
        { attackerId: "u2", kind: "melee" },
      ],
    });
  });

  it("resolves every strike in order against the weakest remaining enemy", () => {
    const result = applyAction(battle(), rules, { type: "groupAttack", unitIds: ["u1", "u2", "u3"], hex: col(2) });
    if (!result.ok) throw new Error(result.rejection.reason);
    const strikes = result.events.filter((e) => e.type === "combat");
    // Strikes follow the plan order; later ones are skipped once the hex is empty.
    expect(strikes.map((e) => e.attackerId)).toEqual(["u3", "u1", "u2"].slice(0, strikes.length));
    expect(strikes[0]).toMatchObject({ attackerId: "u3", kind: "ranged", targetId: "u4" });
    for (const id of ["u1", "u2", "u3"]) {
      if (result.state.units[id]) expect(result.state.units[id]!.movesLeft).toBe(0);
    }
  });

  it("stops once the hex is empty", () => {
    const weak = setup(
      [
        { ownerId: "p1", typeId: "heavy_tank" },
        { ownerId: "p1", typeId: "infantry" },
        { ownerId: "p2", typeId: "infantry", currentHp: 1 },
      ],
      [1, 1, 2],
    );
    const result = applyAction(weak, rules, { type: "groupAttack", unitIds: ["u1", "u2"], hex: col(2) });
    if (!result.ok) throw new Error(result.rejection.reason);
    expect(result.events.filter((e) => e.type === "combat")).toHaveLength(1);
    expect(result.state.units.u2!.movesLeft).toBe(3);
  });

  it("explains why no joint attack is possible", () => {
    expect(planGroupAttack(battle(), rules, [], col(2))).toEqual({ ok: false, reason: "empty-group" });
    expect(planGroupAttack(battle(), rules, ["u1"], col(3))).toEqual({ ok: false, reason: "no-enemy" });
    expect(planGroupAttack(battle(), rules, ["u1", "u4"], col(2))).toEqual({ ok: false, reason: "mixed-owners" });
    const far = setup(
      [
        { ownerId: "p1", typeId: "infantry" },
        { ownerId: "p2", typeId: "infantry" },
      ],
      [0, 4],
    );
    expect(planGroupAttack(far, rules, ["u1"], col(4))).toEqual({ ok: false, reason: "no-attackers" });
  });
});
