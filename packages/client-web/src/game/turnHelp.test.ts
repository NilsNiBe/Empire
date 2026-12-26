import { applyAction, type Action, type GameState } from "@empire/engine";
import { describe, expect, it } from "vitest";
import { DEFAULT_GAME, newGame, rules } from "./content";
import { firstStepsDone, NONE_SKIPPED, nextReadyUnit, openDecisions, readyUnits, skipUnits, untouchedUnits } from "./turnHelp";

const start = newGame({ ...DEFAULT_GAME, map: "small", seed: 1 });

function act(state: GameState, action: Action): GameState {
  const result = applyAction(state, rules, action);
  if (!result.ok) throw new Error(result.rejection.reason);
  return result.state;
}

describe("open decisions", () => {
  it("lists missing research and idle cities until they are settled", () => {
    expect(openDecisions(start, rules).map((d) => (d.kind === "city" ? d.city.name : d.kind))).toEqual(["research", "Redhold", "Westford"]);
    let state = act(start, { type: "setResearch", techId: "banking" });
    state = act(state, { type: "setProduction", cityId: "c1", unitTypeId: "infantry" });
    expect(openDecisions(state, rules).map((d) => (d.kind === "city" ? d.city.name : d.kind))).toEqual(["Westford"]);
  });
});

describe("next unit", () => {
  it("goes round all units waiting for orders", () => {
    const ids = readyUnits(start).map((u) => u.id);
    expect(ids).toHaveLength(12);
    expect(nextReadyUnit(start, rules, null)?.id).toBe(ids[0]);
    expect(nextReadyUnit(start, rules, ids[0]!)?.id).toBe(ids[1]);
    expect(nextReadyUnit(start, rules, ids[11]!)?.id).toBe(ids[0]);
  });

  it("leaves out units that hold their position or are used up", () => {
    const [first] = readyUnits(start);
    const holding = act(start, { type: "holdPosition", unitId: first!.id });
    expect(readyUnits(holding).map((u) => u.id)).not.toContain(first!.id);
    expect(nextReadyUnit({ ...start, units: {} }, rules, null)).toBeNull();
  });

  it("prefers untouched units and reports only those as possibly forgotten", () => {
    const [first, second] = readyUnits(start);
    const moved = { ...start, units: { ...start.units, [second!.id]: { ...second!, movesLeft: 1 } } };
    expect(untouchedUnits(moved, rules).map((u) => u.id)).not.toContain(second!.id);
    expect(readyUnits(moved).map((u) => u.id)).toContain(second!.id);
    expect(nextReadyUnit(moved, rules, first!.id)?.id).not.toBe(second!.id);
  });

  it("leaves skipped units out until the next turn", () => {
    const [first, second] = readyUnits(start);
    const skipped = skipUnits(start, skipUnits(start, NONE_SKIPPED, [first!.id]), [second!.id]);
    expect(readyUnits(start, skipped)).toHaveLength(10);
    expect(nextReadyUnit(start, rules, null, skipped)?.id).not.toBe(first!.id);
    expect(readyUnits({ ...start, turn: 2 }, skipped)).toHaveLength(12);
    // Skipping in the next turn does not bring back the old ones.
    expect(skipUnits({ ...start, turn: 2 }, skipped, [second!.id]).ids.size).toBe(1);
  });
});

describe("first steps", () => {
  it("are recognized from the state", () => {
    expect(firstStepsDone(start, rules, "p1")).toEqual([]);
    const settlers = Object.values(start.units).find((u) => u.ownerId === "p1" && u.typeId === "settlers")!;
    const { [settlers.id]: _used, ...others } = start.units;
    expect(firstStepsDone({ ...start, units: others }, rules, "p1")).toEqual(["found"]);
    const chosen = act(start, { type: "setResearch", techId: "banking" });
    expect(firstStepsDone(chosen, rules, "p1")).toEqual(["research"]);
  });
});
