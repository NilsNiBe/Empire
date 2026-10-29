import { describe, expect, it } from "vitest";
import testMap from "@empire/data/maps/test-map.json";
import testScenario from "@empire/data/scenarios/test-scenario.json";
import { applyAction, type Action, type GameEvent } from "./actions";
import { cityProduction } from "./cities";
import { playerBudget } from "./economy";
import { offsetToHex, type Hex } from "./hex";
import type { MapDefinition } from "./map";
import { loadScenario, type ScenarioDefinition } from "./scenario";
import { cityStability } from "./stability";
import type { GameRules, GameState } from "./state";
import { testRules as rules } from "./testing";

const start = loadScenario(testScenario as unknown as ScenarioDefinition, testMap as unknown as MapDefinition, rules);
const at = (col: number, row: number) => offsetToHex({ col, row });
/** Without luxuries, so a disloyal city in debt stays in crisis while its loyalty slowly recovers. */
const noLuxury: GameRules = { ...rules, resources: { ...rules.resources, luxuryStabilityBonus: 0 } };
const ROUND: Action[] = [{ type: "endTurn" }, { type: "endTurn" }];

function play(
  state: GameState,
  actions: readonly Action[],
  withRules: GameRules = rules,
): { state: GameState; events: GameEvent[] } {
  const events: GameEvent[] = [];
  for (const action of actions) {
    const result = applyAction(state, withRules, action);
    if (!result.ok) throw new Error(`Rejected ${action.type}: ${result.rejection.reason}`);
    state = result.state;
    events.push(...result.events);
  }
  return { state, events };
}

function teleport(state: GameState, unitId: string, to: Hex): GameState {
  return { ...state, units: { ...state.units, [unitId]: { ...state.units[unitId]!, hex: to } } };
}

/** Red cavalry u15 takes Eastmere (c4), far from Red's capital. */
function captured(): GameState {
  return play(teleport(start, "u15", at(10, 2)), [{ type: "moveUnit", unitId: "u15", to: at(11, 2) }]).state;
}

describe("stability (design doc 10.5)", () => {
  it("is a visible sum of named parts", () => {
    // Westford: base 60, garrison +10, 7 hexes from the capital: (7 - 3) × -3, wine nearby +5.
    expect(cityStability(start, rules, start.cities.c2!)).toMatchObject({
      parts: [
        { source: "base", amount: 60 },
        { source: "garrison", amount: 10 },
        { source: "distance", amount: -12 },
        { source: "luxury", amount: 5 },
      ],
      value: 63,
      level: { id: "content" },
    });
  });

  it("starts a captured city with low loyalty that recovers every turn", () => {
    const state = captured();
    expect(state.cities.c4).toMatchObject({ loyalty: 20, originalOwnerId: "p2", ownerId: "p1" });
    expect(cityStability(state, rules, state.cities.c4!).parts).toContainEqual({ source: "loyalty", amount: -20 });
    const later = play(state, ROUND).state;
    expect(later.cities.c4!.loyalty).toBe(30);
  });

  it("cuts production and income in the lower warning levels", () => {
    // Deep in debt and without the garrison, the far-away captured city falls into crisis.
    const state = { ...captured(), treasury: { p1: -100, p2: 20 } };
    const crisis = teleport(state, "u15", at(10, 2));
    const stability = cityStability(crisis, noLuxury, crisis.cities.c4!);
    expect(stability.level.id).toBe("crisis");
    expect(cityProduction(crisis, noLuxury, crisis.cities.c4!).total).toBe(0);
    expect(playerBudget(crisis, noLuxury, "p1").cities.find((c) => c.cityId === "c4")!.income).toBe(0);
  });

  it("announces separation and then returns an ungarrisoned city in crisis to its original owner", () => {
    let state = teleport({ ...captured(), treasury: { p1: -100, p2: 20 } }, "u15", at(10, 2));
    const events: GameEvent[] = [];
    for (let round = 0; round < 3; round++) {
      const result = play(state, ROUND, noLuxury);
      state = { ...result.state, treasury: { ...result.state.treasury, p1: -100 } };
      events.push(...result.events);
    }
    expect(events).toContainEqual({ type: "separationWarning", cityId: "c4", crisisTurns: 1, of: 3 });
    expect(events).toContainEqual({ type: "cityRevolted", cityId: "c4", fromPlayerId: "p1", toPlayerId: "p2" });
    expect(state.cities.c4).toMatchObject({ ownerId: "p2", loyalty: 100 });
  });

  it("grows culture every turn, faster in the capital", () => {
    const state = play(start, ROUND).state;
    expect(state.cities.c1!.culture).toBe(2);
    expect(state.cities.c2!.culture).toBe(1);
  });
});
