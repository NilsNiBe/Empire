import { describe, expect, it } from "vitest";
import testMap from "@empire/data/maps/test-map.json";
import testScenario from "@empire/data/scenarios/test-scenario.json";
import { applyAction } from "./actions";
import type { MapDefinition } from "./map";
import { loadScenario, type ScenarioDefinition } from "./scenario";
import type { GameState } from "./state";
import { testRules as rules } from "./testing";

const start = loadScenario(testScenario as unknown as ScenarioDefinition, testMap as unknown as MapDefinition, rules);

function endTurn(state: GameState): GameState {
  const result = applyAction(state, rules, { type: "endTurn" });
  if (!result.ok) throw new Error(result.rejection.reason);
  return result.state;
}

describe("history", () => {
  it("records every player once per full round", () => {
    const half = endTurn(start);
    expect(half.history).toBeUndefined();
    const round = endTurn(half);
    expect(round.history).toHaveLength(1);
    expect(round.history![0]).toMatchObject({ turn: 1, players: { p1: { cities: 2, citizens: 5, technologies: 0 }, p2: { cities: 2 } } });
    expect(round.history![0]!.players.p1!.army).toBeGreaterThan(0);
    expect(endTurn(endTurn(round)).history!.map((r) => r.turn)).toEqual([1, 2]);
  });
});
