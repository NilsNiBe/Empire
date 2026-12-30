import { describe, expect, it } from "vitest";
import testMap from "@empire/data/maps/test-map.json";
import testScenario from "@empire/data/scenarios/test-scenario.json";
import { applyAction } from "./actions";
import { CITY_TERRAIN_ID, cityAt, suggestCityName } from "./cities";
import { offsetToHex, type Hex } from "./hex";
import { getTile, type MapDefinition } from "./map";
import { loadScenario, type ScenarioDefinition } from "./scenario";
import type { GameState } from "./state";
import { testRules } from "./testing";

const rules = testRules;
const start = loadScenario(testScenario as unknown as ScenarioDefinition, testMap as unknown as MapDefinition, rules);
const at = (col: number, row: number) => offsetToHex({ col, row });
/** Red settlers at (5,3), Blue settlers at (13,4). */
const RED_SETTLERS = "u32";

function teleport(state: GameState, unitId: string, to: Hex): GameState {
  return { ...state, units: { ...state.units, [unitId]: { ...state.units[unitId]!, hex: to } } };
}

describe("founding cities", () => {
  it("turns the settlers into a new city on a city tile", () => {
    expect(start.units[RED_SETTLERS]).toMatchObject({ typeId: "settlers", hex: at(5, 3) });
    const result = applyAction(start, rules, { type: "foundCity", unitId: RED_SETTLERS, name: "  Ashford " });
    if (!result.ok) throw new Error(result.rejection.reason);
    const city = cityAt(result.state, at(5, 3));
    expect(city).toEqual({
      id: "c5",
      name: "Ashford",
      ownerId: "p1",
      hex: at(5, 3),
      capital: false,
      provinceSeat: false,
      originalOwnerId: "p1",
      loyalty: 100,
      culture: 0,
      crisisTurns: 0,
      governor: false,
      population: 1,
      food: 0,
      buildings: [],
      producing: null,
      progress: 0,
    });
    expect(getTile(result.state.map, at(5, 3))?.terrainId).toBe(CITY_TERRAIN_ID);
    expect(result.state.units[RED_SETTLERS]).toBeUndefined();
    expect(result.events).toEqual([{ type: "cityFounded", cityId: "c5", name: "Ashford", ownerId: "p1", unitId: RED_SETTLERS }]);
    expect(result.state.nextCityId).toBe(6);
  });

  it("explains why a city cannot be founded", () => {
    const found = (state: GameState, unitId: string, name = "X") => applyAction(state, rules, { type: "foundCity", unitId, name });
    expect(found(start, "u1")).toMatchObject({ rejection: { reason: "cannot-found" } });
    expect(found(start, "u33")).toMatchObject({ rejection: { reason: "not-your-unit" } });
    expect(found(start, "u99")).toMatchObject({ rejection: { reason: "unknown-unit" } });
    expect(found(start, RED_SETTLERS, " ")).toMatchObject({ rejection: { reason: "invalid-name" } });
    expect(found(teleport(start, RED_SETTLERS, at(4, 2)), RED_SETTLERS)).toMatchObject({
      rejection: { reason: "too-close-to-city", cityId: "c1", minDistance: 3 },
    });
    expect(found(teleport(start, RED_SETTLERS, at(2, 1)), RED_SETTLERS)).toMatchObject({ rejection: { reason: "already-city" } });
    const tired = { ...start, units: { ...start.units, [RED_SETTLERS]: { ...start.units[RED_SETTLERS]!, movesLeft: 0 } } };
    expect(found(tired, RED_SETTLERS)).toMatchObject({ rejection: { reason: "not-enough-moves" } });
  });

  it("makes the first city of a player without a capital the capital", () => {
    const noCapital = { ...start, cities: { ...start.cities, c1: { ...start.cities.c1!, capital: false } } };
    const result = applyAction(noCapital, rules, { type: "foundCity", unitId: RED_SETTLERS, name: "New" });
    expect(result.ok && cityAt(result.state, at(5, 3))?.capital).toBe(true);
  });

  it("suggests the first unused name", () => {
    // Red's own people first: Redhold and Westford stand already.
    const [, , third, fourth] = rules.civilizations.civilizations.find((c) => c.id === "ardenians")!.cityNames!;
    expect(suggestCityName(start, rules)).toBe(third);
    const result = applyAction(start, rules, { type: "foundCity", unitId: RED_SETTLERS, name: third! });
    expect(result.ok && suggestCityName(result.state, rules)).toBe(fourth);
    // Then the names everybody shares.
    const nameless = { ...start, players: start.players.map(({ civilizationId: _c, ...p }) => p) };
    expect(suggestCityName(nameless, rules)).toBe("Northgate");
  });
});
