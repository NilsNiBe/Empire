import { describe, expect, it } from "vitest";
import testMap from "@empire/data/maps/test-map.json";
import testScenario from "@empire/data/scenarios/test-scenario.json";
import { applyAction, type Action, type GameEvent } from "./actions";
import { effectParts } from "./effects";
import type { MapDefinition } from "./map";
import { loadScenario, type ScenarioDefinition } from "./scenario";
import type { GameState } from "./state";
import { testRules as rules } from "./testing";
import { activeEvents, currentSeason, rollEvents } from "./world";

const start = loadScenario(testScenario as unknown as ScenarioDefinition, testMap as unknown as MapDefinition, rules);

describe("climate", () => {
  it("changes the season every four turns, starting in summer", () => {
    const at = (turn: number) => currentSeason({ ...start, turn }, rules).id;
    expect([1, 4, 5, 9, 13, 17].map(at)).toEqual(["summer", "summer", "autumn", "winter", "spring", "summer"]);
  });

  it("applies the season's effects to everybody", () => {
    const winter = { ...start, turn: 9 };
    for (const player of ["p1", "p2"]) {
      expect(effectParts(winter, rules, player, "supplyRange")).toEqual([{ source: "season", name: "Winter", amount: -1 }]);
    }
  });
});

describe("historical events", () => {
  it("are drawn with the game's random generator, each at most once", () => {
    const sure = { ...rules, events: { events: rules.events.events.map((e) => ({ ...e, chancePercent: 100 })) } };
    const first = rollEvents(start, sure, 2);
    expect(first.events).toEqual([{ type: "historicalEvent", eventId: "industrial_boom", untilTurn: 5 }]);
    expect(first.state.rngState).not.toBe(start.rngState);
    const second = rollEvents(first.state, sure, 3);
    expect(second.events[0]?.type === "historicalEvent" && second.events[0].eventId).toBe("epidemic");
  });

  it("apply their effects while they last", () => {
    const booming: GameState = { ...start, activeEvents: [{ id: "industrial_boom", untilTurn: 2 }], pastEventIds: ["industrial_boom"] };
    expect(activeEvents(booming, rules).map((e) => e.id)).toEqual(["industrial_boom"]);
    expect(effectParts(booming, rules, "p1", "cityProduction")).toContainEqual({
      source: "event",
      name: "Industrial Boom",
      amount: 1,
    });
    expect(activeEvents({ ...booming, turn: 3 }, rules)).toEqual([]);
  });

  it("start at the end of a round during normal play", () => {
    let state = start;
    const events: GameEvent[] = [];
    const end: Action = { type: "endTurn" };
    for (let i = 0; i < 40 && state.pastEventIds.length === 0; i++) {
      const result = applyAction(state, rules, end);
      if (!result.ok) throw new Error(result.rejection.reason);
      state = result.state;
      events.push(...result.events);
    }
    expect(events.some((e) => e.type === "historicalEvent")).toBe(true);
  });
});
