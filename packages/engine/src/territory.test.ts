import { describe, expect, it } from "vitest";
import { applyAction } from "./actions";
import { newCity, type City } from "./cities";
import { hexDistance, offsetToHex, parseHexKey, type Hex } from "./hex";
import { loadMap } from "./map";
import { accessibleResources } from "./resources";
import { createGameState, placeUnit, type GameState } from "./state";
import { borderRadius, fieldRadius, landOwner, nextBorderCulture, territory } from "./territory";
import { testRules as rules } from "./testing";
import { canSee } from "./vision";

const at = (col: number, row: number) => offsetToHex({ col, row });

/** An empty 15×7 plain with oil at 5, 3; cities in the middle row. */
function plain(cities: readonly { col: number; ownerId: string; values?: Partial<City> }[]): GameState {
  const rows = Array.from({ length: 7 }, (_, r) => Array.from({ length: 15 }, (_, x) => (r === 3 && cities.some((c) => c.col === x) ? "C" : ".")).join(""));
  const map = loadMap({ id: "m", name: "M", width: 15, height: 7, rows, rivers: [], resources: [{ at: [5, 3], id: "oil" }] }, rules.terrain);
  const state = createGameState(map, [
    { id: "p1", name: "Red" },
    { id: "p2", name: "Blue" },
  ]);
  const list = cities.map((c, i) => ({
    ...newCity({ id: `c${i + 1}`, name: `C${i + 1}`, ownerId: c.ownerId, hex: at(c.col, 3), capital: false, population: 1 }),
    ...c.values,
  }));
  return { ...state, cities: Object.fromEntries(list.map((c) => [c.id, c])) };
}

describe("borders", () => {
  it("widen as a city collects culture", () => {
    const radius = (culture: number) => borderRadius(rules, plain([{ col: 7, ownerId: "p1", values: { culture } }]).cities.c1!);
    expect([0, 14, 15, 59, 60, 999].map(radius)).toEqual([1, 1, 2, 2, 3, 3]);
    const city = plain([{ col: 7, ownerId: "p1", values: { culture: 20 } }]).cities.c1!;
    expect(nextBorderCulture(rules, city)).toBe(60);
    expect(nextBorderCulture(rules, { ...city, culture: 60 })).toBeNull();
  });

  it("reach at least as far as the citizens work the fields", () => {
    const large = plain([{ col: 7, ownerId: "p1", values: { population: rules.cities.fieldPopulation[1]! } }]);
    expect(fieldRadius(rules, large.cities.c1!)).toBe(2);
    expect(landOwner(large, rules, at(9, 3))).toBe("p1");
    expect(nextBorderCulture(rules, large.cities.c1!)).toBe(60);
  });

  it("meet halfway, and further towards the city with less culture", () => {
    const even = plain([
      { col: 4, ownerId: "p1", values: { culture: 60 } },
      { col: 8, ownerId: "p2", values: { culture: 61 } },
    ]);
    expect([5, 6, 7].map((c) => landOwner(even, rules, at(c, 3)))).toEqual(["p1", "p2", "p2"]);
    const uneven = plain([
      { col: 4, ownerId: "p1", values: { culture: 60 } },
      { col: 7, ownerId: "p2" },
    ]);
    expect([4, 5, 6, 7].map((c) => landOwner(uneven, rules, at(c, 3)))).toEqual(["p1", "p1", "p1", "p2"]);
  });

  it("claim nothing beyond their reach and stay on the map", () => {
    const state = plain([{ col: 0, ownerId: "p1" }]);
    const hexes: Hex[] = [...territory(state, rules).keys()].map(parseHexKey);
    expect(hexes.every((h) => hexDistance(h, at(0, 3)) <= 1)).toBe(true);
    expect(landOwner(state, rules, at(5, 3))).toBeNull();
  });
});

describe("what borders mean", () => {
  it("gives resources to the owner of the land, even inside the supply network of others", () => {
    const free = plain([{ col: 3, ownerId: "p1" }]);
    expect(accessibleResources(free, rules, "p1").has("oil")).toBe(true);
    const claimed = plain([
      { col: 3, ownerId: "p1" },
      { col: 6, ownerId: "p2" },
    ]);
    expect(accessibleResources(claimed, rules, "p1").has("oil")).toBe(false);
    expect(accessibleResources(claimed, rules, "p2").has("oil")).toBe(true);
  });

  it("keeps settlers of others out", () => {
    const base = plain([{ col: 10, ownerId: "p2", values: { culture: 60 } }]);
    const found = (col: number) =>
      applyAction(placeUnit(base, rules, { ownerId: "p1", typeId: "settlers", hex: at(col, 3) }), rules, { type: "foundCity", unitId: "u1", name: "X" });
    expect(found(7)).toMatchObject({ rejection: { reason: "foreign-land", ownerId: "p2" } });
    expect(found(6).ok).toBe(true);
  });

  it("lets the owner see all of it", () => {
    const state = plain([{ col: 7, ownerId: "p1", values: { culture: 60 } }]);
    expect(canSee(state, rules, "p1", at(10, 3))).toBe(true);
    expect(canSee(state, rules, "p1", at(11, 3))).toBe(false);
  });
});
