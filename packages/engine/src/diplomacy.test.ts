import { describe, expect, it } from "vitest";
import testMap from "@empire/data/maps/test-map.json";
import testScenario from "@empire/data/scenarios/test-scenario.json";
import { applyAction, type Action, type GameEvent } from "./actions";
import { atWar, relation } from "./diplomacy";
import { effectParts } from "./effects";
import { offsetToHex, type Hex } from "./hex";
import type { MapDefinition } from "./map";
import { loadScenario, type ScenarioDefinition } from "./scenario";
import type { GameState } from "./state";
import { getTechnology } from "./technology";
import { testRules as rules } from "./testing";

const start = loadScenario(testScenario as unknown as ScenarioDefinition, testMap as unknown as MapDefinition, rules);
const at = (col: number, row: number) => offsetToHex({ col, row });
const END: Action = { type: "endTurn" };

function play(state: GameState, actions: readonly Action[]): { state: GameState; events: GameEvent[] } {
  const events: GameEvent[] = [];
  for (const action of actions) {
    const result = applyAction(state, rules, action);
    if (!result.ok) throw new Error(`Rejected ${action.type}: ${result.rejection.reason}`);
    state = result.state;
    events.push(...result.events);
  }
  return { state, events };
}

function teleport(state: GameState, unitId: string, to: Hex): GameState {
  return { ...state, units: { ...state.units, [unitId]: { ...state.units[unitId]!, hex: to } } };
}

/** Red proposes peace, Blue accepts in its turn. */
const atPeace = play(start, [
  { type: "proposeTreaty", toPlayerId: "p2", treaty: "peace" },
  END,
  { type: "answerTreaty", fromPlayerId: "p1", treaty: "peace", accept: true },
  END,
]).state;

describe("diplomacy (design doc 10.6)", () => {
  it("starts at war and makes peace by proposal and acceptance", () => {
    expect(atWar(start, "p1", "p2")).toBe(true);
    expect(relation(atPeace, "p1", "p2")).toEqual({ status: "peace", since: 1, partnership: false });
    expect(atPeace.proposals).toEqual([]);
  });

  it("forbids attacks and entering the partner's cities during peace", () => {
    const near = teleport(teleport(atPeace, "u15", at(10, 2)), "u16", at(10, 3));
    expect(applyAction(near, rules, { type: "attack", attackerId: "u15", targetId: "u16" })).toMatchObject({
      rejection: { reason: "at-peace" },
    });
    expect(applyAction(near, rules, { type: "moveUnit", unitId: "u15", to: at(11, 2) })).toMatchObject({
      rejection: { reason: "at-peace" },
    });
  });

  it("allows war again only after the peace has lasted", () => {
    expect(applyAction(atPeace, rules, { type: "declareWar", onPlayerId: "p2" })).toMatchObject({
      rejection: { reason: "peace-too-recent", turnsLeft: 4 },
    });
    let state = atPeace;
    for (let i = 0; i < 8; i++) state = play(state, [END]).state;
    const war = play(state, [{ type: "declareWar", onPlayerId: "p2" }]);
    expect(war.events).toEqual([{ type: "warDeclared", byPlayerId: "p1", onPlayerId: "p2" }]);
    expect(atWar(war.state, "p1", "p2")).toBe(true);
  });

  it("gives both research partners their bonus", () => {
    const { state } = play(atPeace, [
      { type: "proposeTreaty", toPlayerId: "p2", treaty: "partnership" },
      END,
      { type: "answerTreaty", fromPlayerId: "p1", treaty: "partnership", accept: true },
    ]);
    for (const player of ["p1", "p2"]) {
      expect(effectParts(state, rules, player, "cityResearch")).toContainEqual({
        source: "treaty",
        name: "Research partnership",
        amount: 1,
      });
    }
    expect(applyAction(start, rules, { type: "proposeTreaty", toPlayerId: "p2", treaty: "partnership" })).toMatchObject({
      rejection: { reason: "needs-peace" },
    });
  });

  it("lets unanswered proposals expire", () => {
    const { state } = play(start, [{ type: "proposeTreaty", toPlayerId: "p2", treaty: "peace" }, END, END]);
    expect(state.proposals).toEqual([]);
  });

  it("blocks repeating a declined or ignored offer for a while", () => {
    const offer: Action = { type: "proposeTreaty", toPlayerId: "p2", treaty: "peace" };
    const { state } = play(start, [offer, END, { type: "answerTreaty", fromPlayerId: "p1", treaty: "peace", accept: false }, END]);
    const turnsLeft = rules.diplomacy.refusalCooldownTurns - 1;
    expect(applyAction(state, rules, offer)).toMatchObject({ rejection: { reason: "refused-recently", turnsLeft } });
    expect(applyAction(play(start, [offer, END, END]).state, rules, offer)).toMatchObject({ rejection: { reason: "refused-recently" } });
    const later = play(state, Array.from({ length: 2 * turnsLeft }, () => END)).state;
    expect(applyAction(later, rules, offer).ok).toBe(true);
  });
});

describe("peaceful victories (design doc 10.8)", () => {
  it("wins by science when the victory technology is researched", () => {
    const spaceCost = getTechnology(rules, rules.diplomacy.scienceVictoryTech)!.cost;
    const close = {
      ...start,
      research: { ...start.research, p1: { known: ["rocketry", "mass_media"], current: "space_program", progress: spaceCost - 1 } },
    };
    const { state, events } = play(close, [END, END]);
    expect(events).toContainEqual({ type: "gameWon", winnerId: "p1", condition: "science" });
    expect(state.winnerId).toBe("p1");
  });

  it("wins by culture when the cities together reach the threshold", () => {
    const cultured = { ...start, cities: { ...start.cities, c1: { ...start.cities.c1!, culture: rules.diplomacy.cultureVictoryPoints - 1 } } };
    const { events } = play(cultured, [END, END]);
    expect(events).toContainEqual({ type: "gameWon", winnerId: "p1", condition: "culture" });
  });
});
