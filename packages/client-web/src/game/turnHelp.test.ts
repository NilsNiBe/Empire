import { applyAction, type Action, type GameState } from "@empire/engine";
import { describe, expect, it } from "vitest";
import { DEFAULT_GAME, newGame, rules } from "./content";
import { firstStepsDone, nextReadyUnit, openDecisions, readyUnits } from "./turnHelp";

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
    expect(nextReadyUnit(start, null)?.id).toBe(ids[0]);
    expect(nextReadyUnit(start, ids[0]!)?.id).toBe(ids[1]);
    expect(nextReadyUnit(start, ids[11]!)?.id).toBe(ids[0]);
  });

  it("leaves out units that hold their position or are used up", () => {
    const [first] = readyUnits(start);
    const holding = act(start, { type: "holdPosition", unitId: first!.id });
    expect(readyUnits(holding).map((u) => u.id)).not.toContain(first!.id);
    expect(nextReadyUnit({ ...start, units: {} }, null)).toBeNull();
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
