import { describe, expect, it } from "vitest";
import combatRules from "@empire/data/combat.json";
import cityRules from "@empire/data/cities.json";
import technologyRules from "@empire/data/technologies.json";
import terrainRules from "@empire/data/terrain.json";
import unitRules from "@empire/data/units.json";
import testMap from "@empire/data/maps/test-map.json";
import testScenario from "@empire/data/scenarios/test-scenario.json";
import { applyAction, type Action } from "./actions";
import { offsetToHex } from "./hex";
import type { MapDefinition } from "./map";
import { createSaveGame, parseSaveGame, SAVE_FORMAT_VERSION, serializeSaveGame } from "./savegame";
import { loadScenario, type ScenarioDefinition } from "./scenario";
import type { GameRules, GameState } from "./state";

const rules: GameRules = { terrain: terrainRules, units: unitRules, combat: combatRules, cities: cityRules, technologies: technologyRules };
const start = loadScenario(testScenario as unknown as ScenarioDefinition, testMap as unknown as MapDefinition, rules);
const at = (col: number, row: number) => offsetToHex({ col, row });

function play(state: GameState, actions: readonly Action[]): GameState {
  return actions.reduce((s, action) => {
    const result = applyAction(s, rules, action);
    if (!result.ok) throw new Error(`Rejected: ${result.rejection.reason}`);
    return result.state;
  }, state);
}

describe("save games", () => {
  it("round-trips the full game state", () => {
    const state = play(start, [{ type: "endTurn" }, { type: "endTurn" }]);
    const json = serializeSaveGame(createSaveGame(state, "test-scenario", "2026-10-29T20:00:00.000Z"));
    const loaded = parseSaveGame(json);
    expect(loaded).toEqual({
      ok: true,
      save: expect.objectContaining({ formatVersion: SAVE_FORMAT_VERSION, scenarioId: "test-scenario", state }),
    });
  });

  it("continues identically after loading, including random results", () => {
    // Red cavalry u15 rides to the river, both players pass, then it moves next to Blue and attacks.
    const before: Action[] = [
      { type: "moveUnit", unitId: "u15", to: at(10, 4) },
      { type: "endTurn" },
      { type: "endTurn" },
      { type: "moveUnit", unitId: "u15", to: at(11, 4) },
    ];
    const after: Action[] = [{ type: "attack", attackerId: "u15", targetId: "u25" }];
    const midGame = play(start, before);
    const loaded = parseSaveGame(serializeSaveGame(createSaveGame(midGame, "test-scenario", "x")));
    if (!loaded.ok) throw new Error(loaded.reason);
    expect(play(loaded.save.state, after)).toEqual(play(midGame, after));
  });

  it("rejects saves from unknown format versions", () => {
    const save = createSaveGame(start, "test-scenario", "x");
    const tooNew = JSON.stringify({ ...save, formatVersion: SAVE_FORMAT_VERSION + 1 });
    expect(parseSaveGame(tooNew)).toEqual({
      ok: false,
      reason: "unsupported-version",
      formatVersion: SAVE_FORMAT_VERSION + 1,
    });
    expect(parseSaveGame(JSON.stringify({ ...save, formatVersion: 0 }))).toMatchObject({ reason: "unsupported-version" });
  });

  it("migrates version 1 saves, which had no cities", () => {
    const { cities: _cities, ...stateV1 } = start;
    const v1 = JSON.stringify({ ...createSaveGame(start, "test-scenario", "x"), formatVersion: 1, state: stateV1 });
    const loaded = parseSaveGame(v1);
    if (!loaded.ok) throw new Error(loaded.reason);
    expect(loaded.save.state).toEqual({ ...start, cities: {} });
  });

  it("migrates version 2 saves, whose cities had no production yet", () => {
    const citiesV2 = Object.fromEntries(
      Object.entries(start.cities).map(([id, { producing: _p, progress: _q, ...city }]) => [id, city]),
    );
    const v2 = JSON.stringify({ ...createSaveGame(start, "test-scenario", "x"), formatVersion: 2, state: { ...start, cities: citiesV2 } });
    const loaded = parseSaveGame(v2);
    if (!loaded.ok) throw new Error(loaded.reason);
    expect(loaded.save.state).toEqual(start);
  });

  it("rejects broken or foreign data", () => {
    expect(parseSaveGame("{not json")).toEqual({ ok: false, reason: "invalid-json" });
    expect(parseSaveGame("[1,2,3]")).toEqual({ ok: false, reason: "not-a-save" });
    expect(parseSaveGame(JSON.stringify({ formatVersion: 1, state: {} }))).toEqual({ ok: false, reason: "not-a-save" });
  });
});
