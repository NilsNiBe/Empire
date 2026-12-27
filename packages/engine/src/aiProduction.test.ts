import { describe, expect, it } from "vitest";
import testMap from "@empire/data/maps/test-map.json";
import testScenario from "@empire/data/scenarios/test-scenario.json";
import { applyAction, type Action } from "./actions";
import { nextAiAction } from "./ai";
import { buyAction, chooseProduction, GOLD_RESERVE, productionAction } from "./aiProduction";
import { ownCities } from "./aiCommon";
import { cityProduction } from "./cities";
import type { MapDefinition } from "./map";
import { loadScenario, type ScenarioDefinition } from "./scenario";
import type { GameState } from "./state";
import { testRules as rules } from "./testing";

const start = loadScenario(testScenario as unknown as ScenarioDefinition, testMap as unknown as MapDefinition, rules);

function act(state: GameState, action: Action): GameState {
  const result = applyAction(state, rules, action);
  if (!result.ok) throw new Error(`${action.type} rejected: ${result.rejection.reason}`);
  return result.state;
}

/** Applies production choices until the AI is content; fails if it keeps changing its mind. */
function settle(state: GameState): GameState {
  for (let i = 0; i < 20; i++) {
    const action = productionAction(state, rules);
    if (!action) return state;
    state = act(state, action);
  }
  throw new Error("production choices do not settle");
}

function withCity(state: GameState, cityId: string, change: Partial<GameState["cities"][string]>): GameState {
  return { ...state, cities: { ...state.cities, [cityId]: { ...state.cities[cityId]!, ...change } } };
}

describe("AI production", () => {
  it("reconsiders a city that has just finished a unit, but not one in the middle of the work", () => {
    const settled = settle(start);
    const [city] = ownCities(settled, "p1");
    const better = city!.producing!;
    const other = better === "infantry" ? "cavalry" : "infantry";
    const fresh = withCity(settled, city!.id, { producing: other, progress: 1 });
    expect(productionAction(fresh, rules)).toEqual({ type: "setProduction", cityId: city!.id, unitTypeId: better });
    const halfDone = withCity(settled, city!.id, { producing: other, progress: cityProduction(settled, rules, city!).total + 1 });
    expect(productionAction(halfDone, rules)).toBeNull();
  });

  it("does not build a second pair of settlers while the first are on their way", () => {
    const settlers = Object.values(start.units).some((u) => u.ownerId === "p1" && u.typeId === "settlers");
    expect(settlers).toBe(true);
    expect(ownCities(settle(start), "p1").map((c) => c.producing)).not.toContain("settlers");
  });

  it("puts a garrison before everything else", () => {
    const [city] = ownCities(start, "p1");
    const units = Object.fromEntries(Object.entries(start.units).filter(([, u]) => u.ownerId !== "p1"));
    expect(chooseProduction({ ...start, units }, rules, city!).id).toBe("infantry");
  });

  it("spends gold beyond the reserve on what the cities build", () => {
    // Small cities need more than one turn for a unit.
    const cities = Object.fromEntries(Object.entries(start.cities).map(([id, c]) => [id, { ...c, population: 1 }]));
    const rich = { ...settle({ ...start, cities }), treasury: { p1: 200, p2: 0 } };
    expect(buyAction(rich, rules, false)).toMatchObject({ type: "buyUnit" });
    expect(buyAction({ ...rich, treasury: { p1: GOLD_RESERVE, p2: 0 } }, rules, false)).toBeNull();
  });
});

describe("AI diplomacy", () => {
  it("does not take the first few units of a game for a lost war", () => {
    // Red has one infantry unit, Blue nothing yet.
    const infantry = Object.values(start.units).find((u) => u.ownerId === "p1" && u.typeId === "infantry")!;
    const early = act({ ...start, units: { [infantry.id]: infantry } }, { type: "endTurn" });
    expect(nextAiAction(early, rules)).not.toMatchObject({ type: "proposeTreaty" });
  });

  it("does not repeat a declined peace offer every turn", () => {
    const refused = act(act(act(start, { type: "endTurn" }), { type: "proposeTreaty", toPlayerId: "p1", treaty: "peace" }), { type: "endTurn" });
    const declined = act(refused, { type: "answerTreaty", fromPlayerId: "p2", treaty: "peace", accept: false });
    // Blue has almost nothing left, so it would offer peace again if it could.
    const keep = Object.values(declined.units).find((u) => u.ownerId === "p2")!;
    const weak = { ...declined, units: Object.fromEntries(Object.entries(declined.units).filter(([, u]) => u.ownerId === "p1" || u === keep)) };
    let state = act(weak, { type: "endTurn" });
    expect(nextAiAction(state, rules)).not.toMatchObject({ type: "proposeTreaty" });
    state = { ...state, turn: state.turn + rules.diplomacy.refusalCooldownTurns };
    expect(nextAiAction(state, rules)).toMatchObject({ type: "proposeTreaty", treaty: "peace" });
  });
});
