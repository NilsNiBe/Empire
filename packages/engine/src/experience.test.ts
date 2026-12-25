import { describe, expect, it } from "vitest";
import { applyAction } from "./actions";
import { gainExperience, levelFor, pointsToNextLevel } from "./experience";
import { offsetToHex } from "./hex";
import { loadMap } from "./map";
import { createGameState, placeUnit, type GameState } from "./state";
import { testRules as rules } from "./testing";

const col = (c: number) => offsetToHex({ col: c, row: 0 });
const { pointsPerFight, pointsPerKill, thresholds } = rules.combat.experience;

function duel(targetHp: number, targetType = "infantry"): GameState {
  const map = loadMap({ id: "row", name: "Row", width: 4, height: 1, rows: ["...."], rivers: [] }, rules.terrain);
  let state = createGameState(map, [
    { id: "p1", name: "Red" },
    { id: "p2", name: "Blue" },
  ]);
  state = placeUnit(state, rules, { ownerId: "p1", typeId: "infantry", hex: col(1) });
  return placeUnit(state, rules, { ownerId: "p2", typeId: targetType, hex: col(2), currentHp: targetHp });
}

function attack(state: GameState) {
  const result = applyAction(state, rules, { type: "attack", attackerId: "u1", targetId: "u2" });
  if (!result.ok) throw new Error(result.rejection.reason);
  return result;
}

describe("battle experience", () => {
  it("gives both sides points for a fight they survive", () => {
    const { state } = attack(duel(10));
    expect(state.units.u1!.xp).toBe(pointsPerFight);
    expect(state.units.u2!.xp).toBe(pointsPerFight);
  });

  it("gives extra points for destroying a unit and announces promotions", () => {
    const { state, events } = attack(duel(1));
    expect(state.units.u1).toMatchObject({ xp: pointsPerFight + pointsPerKill, experience: "regular" });
    expect(events).toContainEqual({ type: "unitPromoted", unitId: "u1", unitTypeId: "infantry", ownerId: "p1", experience: "regular" });
  });

  it("maps points to levels and names what is missing", () => {
    expect(levelFor(rules, 0)).toBe("recruit");
    expect(levelFor(rules, thresholds.veteran)).toBe("veteran");
    expect(levelFor(rules, thresholds.elite + 50)).toBe("elite");
    const unit = duel(10).units.u1!;
    expect(pointsToNextLevel(rules, unit)).toBe(thresholds.regular);
    expect(pointsToNextLevel(rules, { ...unit, experience: "elite", xp: thresholds.elite })).toBeNull();
  });

  it("starts units placed as veterans at that level's points", () => {
    const veteran = placeUnit(duel(10), rules, { ownerId: "p1", typeId: "infantry", hex: col(0), experience: "veteran" }).units.u3!;
    expect(veteran.xp).toBe(thresholds.veteran);
    expect(gainExperience(rules, veteran, false).unit.experience).toBe("veteran");
  });
});
