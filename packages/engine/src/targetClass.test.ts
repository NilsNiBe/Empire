import { describe, expect, it } from "vitest";
import combatRules from "@empire/data/combat.json";
import cityRules from "@empire/data/cities.json";
import technologyRules from "@empire/data/technologies.json";
import terrainRules from "@empire/data/terrain.json";
import unitRules from "@empire/data/units.json";
import { autoTarget, classModifier, previewAttack } from "./combat";
import { offsetToHex } from "./hex";
import { loadMap } from "./map";
import { createGameState, placeUnit, type GameRules, type GameState } from "./state";

const rules: GameRules = {
  terrain: terrainRules,
  units: unitRules,
  combat: combatRules,
  cities: cityRules,
  technologies: technologyRules,
};
const col = (c: number) => offsetToHex({ col: c, row: 0 });

function duel(attackerType: string, defenders: readonly string[]): GameState {
  const map = loadMap({ id: "row", name: "Row", width: 3, height: 1, rows: ["..."], rivers: [] }, rules.terrain);
  let state = createGameState(map, [
    { id: "p1", name: "Red" },
    { id: "p2", name: "Blue" },
  ]);
  state = placeUnit(state, rules, { ownerId: "p1", typeId: attackerType, hex: col(0) });
  for (const typeId of defenders) state = placeUnit(state, rules, { ownerId: "p2", typeId, hex: col(1) });
  return state;
}

describe("target classes (design doc 6.4)", () => {
  it("shows the class modifier as its own attack factor", () => {
    const preview = previewAttack(duel("infantry", ["tank"]), rules, "u1", "u2");
    expect(preview).toMatchObject({ attack: { factors: expect.arrayContaining([{ kind: "targetClass", multiplier: 0.7 }]) } });
    const state = duel("tank", ["infantry"]);
    expect(classModifier(rules, state.units.u1!, state.units.u2!)).toBe(1.1);
  });

  it("applies to the counterattack from the defender's point of view", () => {
    // A tank attacked by infantry strikes back at 110 %, infantry hits it at 70 %.
    const preview = previewAttack(duel("infantry", ["tank"]), rules, "u1", "u2");
    if (!("counter" in preview) || !preview.counter) throw new Error("expected a counter");
    expect(preview.counter.max).toBeGreaterThan(preview.damage.max);
  });

  it("auto-targets the unit the attacker hurts most, not just the weakest defense", () => {
    // Cavalry does 60 % against armor and 125 % against artillery.
    const state = duel("cavalry", ["tank", "artillery"]);
    expect(autoTarget(state, rules, "u1", col(1))?.typeId).toBe("artillery");
  });
});
