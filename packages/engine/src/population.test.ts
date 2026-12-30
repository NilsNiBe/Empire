import { describe, expect, it } from "vitest";
import testMap from "@empire/data/maps/test-map.json";
import testScenario from "@empire/data/scenarios/test-scenario.json";
import { applyAction, type Action, type GameEvent } from "./actions";
import { chooseProduction } from "./ai";
import { cityProduction, newCity, turnsToComplete, type City } from "./cities";
import { hexDistance, hexKey, offsetToHex } from "./hex";
import { loadMap, type MapDefinition } from "./map";
import { cityFood, isBesieged, runGrowth, workedFields } from "./population";
import { createSaveGame, parseSaveGame } from "./savegame";
import { loadScenario, type ScenarioDefinition } from "./scenario";
import { createGameState, placeUnit, type GameState } from "./state";
import { testRules as rules } from "./testing";

const at = (col: number, row: number) => offsetToHex({ col, row });
const c = rules.cities;

/** One red city in the middle of a 5×5 map; `rows` are the three rows around it. */
function cityOn(rows: readonly [string, string, string], population: number, values: Partial<City> = {}): GameState {
  const map = loadMap({ id: "m", name: "M", width: 5, height: 5, rows: [".....", ...rows, "....."], rivers: [] }, rules.terrain);
  const state = createGameState(map, [
    { id: "p1", name: "Red" },
    { id: "p2", name: "Blue" },
  ]);
  const city = newCity({ id: "c1", name: "A", ownerId: "p1", hex: at(2, 2), capital: false, population });
  return { ...state, cities: { c1: { ...city, ...values } } };
}

const PLAINS = [".....", "..C..", "....."] as const;
const MIXED = [".ff..", ".hCm.", "....."] as const;
const DESERT = ["ddddd", "ddCdd", "ddddd"] as const;

function play(state: GameState, actions: readonly Action[]): { state: GameState; events: GameEvent[] } {
  const events: GameEvent[] = [];
  for (const action of actions) {
    const result = applyAction(state, rules, action);
    if (!result.ok) throw new Error(`Rejected: ${result.rejection.reason}`);
    state = result.state;
    events.push(...result.events);
  }
  return { state, events };
}

const ROUND: Action[] = [{ type: "endTurn" }, { type: "endTurn" }];

describe("worked fields", () => {
  it("gives every citizen one hex, the best first", () => {
    const names = (population: number) => {
      const state = cityOn(MIXED, population);
      return workedFields(state, rules, state.cities.c1!).map((f) => f.terrain.id);
    };
    expect(names(1)).toEqual(["forest"]);
    expect(names(3).slice(0, 2)).toEqual(["forest", "forest"]);
    expect(names(3)[2]).toBe("plains");
    expect(names(4)).toEqual(["forest", "forest", "plains", "plains"]);
  });

  it("adds the hexes behind the neighbors once the city is large enough", () => {
    const reach = (population: number) => {
      const state = cityOn(PLAINS, population);
      return Math.max(...workedFields(state, rules, state.cities.c1!).map((f) => hexDistance(f.hex, at(2, 2))));
    };
    const needed = c.fieldPopulation[1]!;
    expect(reach(needed - 1)).toBe(1);
    // With equal fields the closer ones come first, so the seventh citizen is the first to go further.
    expect(reach(6)).toBe(1);
    expect(reach(7)).toBe(2);
    // From that size on better fields further away are preferred.
    const far = cityOn(["f..f.", "..C..", "f..f."], needed);
    expect(workedFields(far, rules, far.cities.c1!).slice(0, 4).map((f) => f.terrain.id)).toEqual(["forest", "forest", "forest", "forest"]);
    const near = cityOn(["f..f.", "..C..", "f..f."], needed - 1);
    expect(workedFields(near, rules, near.cities.c1!).every((f) => f.terrain.id === "plains")).toBe(true);
  });

  it("never works a field twice, nor on the land of others", () => {
    const map = loadMap({ id: "m", name: "M", width: 11, height: 7, rows: Array.from({ length: 7 }, (_, r) => (r === 3 ? "...C...C..." : "...........")), rivers: [] }, rules.terrain);
    const base = createGameState(map, [{ id: "p1", name: "Red" }, { id: "p2", name: "Blue" }]);
    const both = (second: string, population = c.maxPopulation) => {
      const cities = {
        c1: newCity({ id: "c1", name: "A", ownerId: "p1", hex: at(3, 3), capital: false, population: c.maxPopulation }),
        c2: newCity({ id: "c2", name: "B", ownerId: second, hex: at(7, 3), capital: false, population }),
      };
      const state = { ...base, cities };
      return [cities.c1, cities.c2].map((city) => workedFields(state, rules, city).map((f) => hexKey(f.hex)));
    };
    for (const second of ["p1", "p2"]) {
      const [a, b] = both(second);
      expect(a!.filter((h) => b!.includes(h))).toEqual([]);
      expect([a!.length, b!.length]).toEqual([c.maxPopulation, c.maxPopulation]);
    }
  });

  it("makes production depend on the size of the city", () => {
    const total = (population: number) => {
      const state = cityOn(MIXED, population);
      return cityProduction(state, rules, state.cities.c1!).total;
    };
    expect([1, 2, 4].map(total)).toEqual([1, 2, 2].map((n) => c.baseProduction + n));
  });
});

describe("growth", () => {
  it("adds a citizen when the food store is full and keeps the rest", () => {
    const needed = c.growthBaseFood + c.growthFoodPerCitizen;
    // Base food and one field of plains, minus what the citizen eats.
    const surplus = c.baseFood + 2 - c.foodPerCitizen;
    const state = cityOn(PLAINS, 1, { food: needed - 1 });
    expect(cityFood(state, rules, state.cities.c1!)).toMatchObject({ surplus, needed, stop: null, turns: 1 });
    const grown = runGrowth(state, rules, "p1");
    expect(grown.state.cities.c1).toMatchObject({ population: 2, food: surplus - 1 });
    expect(grown.events).toEqual([{ type: "cityGrew", cityId: "c1", population: 2 }]);
  });

  it("takes exactly as many turns as announced", () => {
    let state = cityOn(PLAINS, 1);
    const announced = cityFood(state, rules, state.cities.c1!).turns!;
    for (let i = 1; i <= announced; i++) {
      expect(state.cities.c1!.population).toBe(1);
      state = runGrowth(state, rules, "p1").state;
    }
    expect(state.cities.c1!.population).toBe(2);
  });

  it("stops at the full size, without spare food and next to enemies, but never starves", () => {
    const full = cityOn(PLAINS, c.maxPopulation);
    expect(cityFood(full, rules, full.cities.c1!).stop).toBe("full-size");
    expect(runGrowth(full, rules, "p1").state).toEqual(full);

    const hungry = cityOn(DESERT, 4);
    expect(cityFood(hungry, rules, hungry.cities.c1!)).toMatchObject({ stop: "no-food", turns: null });
    expect(runGrowth(hungry, rules, "p1").state).toEqual(hungry);

    const open = cityOn(PLAINS, 1);
    const besieged = placeUnit(open, rules, { ownerId: "p2", typeId: "infantry", hex: at(1, 2) });
    expect(cityFood(besieged, rules, besieged.cities.c1!).stop).toBe("besieged");
    expect(runGrowth(besieged, rules, "p1").state.cities.c1!.food).toBe(0);
  });

  it("counts only fighting enemies right beside the city as a siege", () => {
    const open = cityOn(PLAINS, 1);
    const besieged = (ownerId: string, typeId: string, col: number) => {
      const state = placeUnit(open, rules, { ownerId, typeId, hex: at(col, 2) });
      return isBesieged(state, rules, state.cities.c1!);
    };
    expect(besieged("p2", "infantry", 1)).toBe(true);
    expect(besieged("p2", "settlers", 1)).toBe(false);
    expect(besieged("p2", "infantry", 0)).toBe(false);
    expect(besieged("p1", "infantry", 1)).toBe(false);
  });

  it("happens at the start of the owner's turn", () => {
    const start = loadScenario(testScenario as unknown as ScenarioDefinition, testMap as unknown as MapDefinition, rules);
    expect(start.cities.c1!.population).toBe(c.capitalStartPopulation);
    expect(start.cities.c2!.population).toBe(c.startPopulation);
    const blueTurn = play(start, [{ type: "endTurn" }]).state;
    expect(blueTurn.cities.c1!.food).toBe(0);
    expect(play(blueTurn, [{ type: "endTurn" }]).state.cities.c1!.food).toBeGreaterThan(0);
  });
});

describe("settlers and citizens", () => {
  const ready = { producing: "settlers", progress: 10 };

  it("take one citizen with them", () => {
    const { state, events } = play(cityOn(PLAINS, 3, ready), ROUND);
    expect(events).toContainEqual(expect.objectContaining({ type: "unitProduced", unitTypeId: "settlers" }));
    expect(state.cities.c1!.population).toBe(2);
  });

  it("wait in a city with a single citizen, for as long as announced", () => {
    let state = cityOn(PLAINS, 1, ready);
    const turns = turnsToComplete(state, rules, state.cities.c1!)!;
    expect(turns).toBeGreaterThan(1);
    const first = play(state, ROUND);
    expect(first.events).toContainEqual({ type: "productionBlocked", cause: "population", cityId: "c1", unitTypeId: "settlers", needed: 2 });
    expect(first.state.cities.c1!.progress).toBe(10);
    for (let i = 1; i <= turns; i++) {
      expect(Object.keys(state.units)).toHaveLength(0);
      state = play(state, ROUND).state;
    }
    expect(Object.values(state.units)).toMatchObject([{ typeId: "settlers" }]);
    expect(state.cities.c1!.population).toBe(1);
  });

  it("never finish where the city cannot grow", () => {
    const state = cityOn(PLAINS, 1, ready);
    const besieged = placeUnit(state, rules, { ownerId: "p2", typeId: "infantry", hex: at(1, 2) });
    expect(turnsToComplete(besieged, rules, besieged.cities.c1!)).toBeNull();
  });

  it("cannot be bought in a city that is too small", () => {
    const state = { ...cityOn(PLAINS, 1, { producing: "settlers" }), treasury: { p1: 100 } };
    expect(applyAction(state, rules, { type: "buyUnit", cityId: "c1" })).toMatchObject({ rejection: { reason: "city-too-small", needed: 2 } });
    const larger = { ...cityOn(PLAINS, 2, { producing: "settlers" }), treasury: { p1: 100 } };
    expect(applyAction(larger, rules, { type: "buyUnit", cityId: "c1" }).ok).toBe(true);
  });

  it("are only chosen by the computer when a citizen can be spared", () => {
    const large = (population: number) => {
      const map = loadMap({ id: "m", name: "M", width: 9, height: 9, rows: Array.from({ length: 9 }, (_, r) => (r === 4 ? "....C...." : ".........")), rivers: [] }, rules.terrain);
      const state = createGameState(map, [{ id: "p1", name: "Red" }]);
      const city = newCity({ id: "c1", name: "A", ownerId: "p1", hex: at(4, 4), capital: false, population });
      return { ...state, cities: { c1: city } };
    };
    expect(chooseProduction(large(2), rules, large(2).cities.c1!).id).toBe("settlers");
    expect(chooseProduction(large(1), rules, large(1).cities.c1!).id).not.toBe("settlers");
  });
});

describe("conquest and old saves", () => {
  it("costs a captured city a citizen and its food, but never the last one", () => {
    const capture = (population: number) => {
      let state = cityOn(PLAINS, population, { ownerId: "p2", originalOwnerId: "p2", food: 5 });
      state = placeUnit(state, rules, { ownerId: "p1", typeId: "infantry", hex: at(1, 2) });
      return play(state, [{ type: "moveUnit", unitId: "u1", to: at(2, 2) }]).state.cities.c1!;
    };
    expect(capture(4)).toMatchObject({ ownerId: "p1", population: 3, food: 0 });
    expect(capture(1)).toMatchObject({ ownerId: "p1", population: 1 });
  });

  it("gives cities of older saves the full size, so they keep their production", () => {
    const state = cityOn(MIXED, 2);
    const { population: _p, food: _f, ...city } = state.cities.c1!;
    const raw = { ...createSaveGame(state, "s", "x"), formatVersion: 20, state: { ...state, cities: { c1: city } } };
    const loaded = parseSaveGame(JSON.stringify(raw));
    if (!loaded.ok) throw new Error(loaded.reason);
    expect(loaded.save.state.cities.c1).toMatchObject({ population: 6, food: 0 });
  });
});
