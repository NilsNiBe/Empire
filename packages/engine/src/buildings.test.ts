import { describe, expect, it } from "vitest";
import testMap from "@empire/data/maps/test-map.json";
import testScenario from "@empire/data/scenarios/test-scenario.json";
import { applyAction, type Action, type GameEvent } from "./actions";
import { buildingsOf, validateBuildingRules } from "./buildings";
import { cityProduction, type City } from "./cities";
import { effectiveDefense } from "./combat";
import { playerBudget } from "./economy";
import { offsetToHex } from "./hex";
import type { MapDefinition } from "./map";
import { cityFood } from "./population";
import { createSaveGame, parseSaveGame } from "./savegame";
import { loadScenario, type ScenarioDefinition } from "./scenario";
import { cityStability } from "./stability";
import { placeUnit, type GameState } from "./state";
import { researchPerTurn } from "./technology";
import { testRules as rules } from "./testing";
import { getUnitType } from "./units";

const start = loadScenario(testScenario as unknown as ScenarioDefinition, testMap as unknown as MapDefinition, rules);
const at = (col: number, row: number) => offsetToHex({ col, row });
const ROUND: Action[] = [{ type: "endTurn" }, { type: "endTurn" }];

const withCity = (id: string, values: Partial<City>, state: GameState = start): GameState => ({
  ...state,
  cities: { ...state.cities, [id]: { ...state.cities[id]!, ...values } },
});
const knowing = (techs: string[], state: GameState = start): GameState => ({
  ...state,
  research: { ...state.research, p1: { known: techs, current: null, progress: 0 } },
});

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

describe("putting up buildings", () => {
  it("happens once per city, after which the city waits for an order", () => {
    const { state, events } = play(withCity("c1", { progress: 9 }), [{ type: "setProduction", cityId: "c1", unitTypeId: "granary" }, ...ROUND]);
    expect(events).toContainEqual({ type: "buildingBuilt", buildingId: "granary", cityId: "c1" });
    expect(state.cities.c1).toMatchObject({ buildings: ["granary"], producing: null, progress: 5 });
    expect(applyAction(state, rules, { type: "setProduction", cityId: "c1", unitTypeId: "granary" })).toMatchObject({
      rejection: { reason: "building-exists", buildingId: "granary" },
    });
    expect(applyAction(state, rules, { type: "setProduction", cityId: "c2", unitTypeId: "granary" }).ok).toBe(true);
  });

  it("needs the technology", () => {
    const order: Action = { type: "setProduction", cityId: "c1", unitTypeId: "market" };
    expect(applyAction(start, rules, order)).toMatchObject({ rejection: { reason: "tech-missing", techId: "currency" } });
    expect(applyAction(knowing(["currency"]), rules, order).ok).toBe(true);
  });

  it("can be bought", () => {
    const rich = { ...withCity("c1", { producing: "granary" }), treasury: { ...start.treasury, p1: 100 } };
    expect(play(rich, [{ type: "buyUnit", cityId: "c1" }, ...ROUND]).state.cities.c1!.buildings).toEqual(["granary"]);
  });
});

describe("effects of buildings", () => {
  const built = (buildings: string[], population = 5) => withCity("c1", { buildings, population });
  const c1 = (state: GameState) => state.cities.c1!;

  it("grow with the citizens", () => {
    const none = built([]);
    const all = built(["factory", "library", "market"]);
    expect(cityProduction(all, rules, c1(all)).total - cityProduction(none, rules, c1(none)).total).toBe(2);
    expect(cityProduction(all, rules, c1(all)).parts).toContainEqual({ source: "buildings", amount: 2 });
    expect(researchPerTurn(all, rules, "p1") - researchPerTurn(none, rules, "p1")).toBe(2);
    const budget = (state: GameState) => playerBudget(state, rules, "p1").cities.find((c) => c.cityId === "c1")!;
    expect(budget(all).income - budget(none).income).toBe(2);
    expect(budget(all).buildingUpkeep).toBe(2);
    expect(budget(all).net).toBe(budget(none).net);
    const small = built(["library"], 1);
    expect(researchPerTurn(small, rules, "p1")).toBe(researchPerTurn(built([], 1), rules, "p1"));
  });

  it("feed, calm and educate", () => {
    const none = built([], 2);
    const some = built(["granary", "theater"], 2);
    expect(cityFood(some, rules, c1(some)).surplus - cityFood(none, rules, c1(none)).surplus).toBe(2);
    expect(cityStability(some, rules, c1(some)).parts).toContainEqual({ source: "buildings", amount: 5 });
    const culture = (state: GameState) => play(state, ROUND).state.cities.c1!.culture;
    expect(culture(some) - culture(none)).toBe(2);
  });

  it("train units in barracks", () => {
    const { state } = play(withCity("c1", { buildings: ["barracks"], producing: "infantry", progress: getUnitType(rules.units, "infantry").productionCost }), ROUND);
    expect(Object.values(state.units).find((u) => u.hex.q === c1(start).hex.q && u.hex.r === c1(start).hex.r)).toMatchObject({ experience: "regular", xp: 2 });
  });

  it("protect only the owner's units inside the walls", () => {
    const state = placeUnit(built(["walls"]), rules, { ownerId: "p1", typeId: "infantry", hex: at(2, 1) });
    const walls = (id: string) => effectiveDefense(state, rules, state.units[id]!).factors.find((f) => f.kind === "walls")!.multiplier;
    expect(walls(`u${state.nextUnitId - 1}`)).toBe(1.25);
    expect(walls("u1")).toBe(1);
  });

  it("outlast a conquest, except for walls", () => {
    let state = withCity("c4", { buildings: ["walls", "library"] });
    state = { ...state, units: { ...state.units, u15: { ...state.units.u15!, hex: at(10, 2) } } };
    state = play(state, [{ type: "moveUnit", unitId: "u15", to: at(11, 2) }]).state;
    expect(state.cities.c4).toMatchObject({ ownerId: "p1", buildings: ["library"] });
  });
});

describe("building data", () => {
  it("is consistent and appears in older saves as empty", () => {
    expect(validateBuildingRules(rules)).toEqual([]);
    const broken = { ...rules, buildings: { buildings: [{ id: "infantry", name: "X", cost: 0, upkeep: 0, requires: "nothing", effects: [] }] } };
    expect(validateBuildingRules(broken)).toHaveLength(3);
    const { buildings: _b, ...city } = start.cities.c1!;
    const raw = { ...createSaveGame(start, "s", "x"), formatVersion: 21, state: { ...start, cities: { c1: city } } };
    const loaded = parseSaveGame(JSON.stringify(raw));
    if (!loaded.ok) throw new Error(loaded.reason);
    expect(buildingsOf(rules, loaded.save.state.cities.c1!)).toEqual([]);
  });
});
