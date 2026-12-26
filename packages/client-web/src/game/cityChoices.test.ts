import { describe, expect, it } from "vitest";
import { cityChoices, turnsText } from "./cityChoices";
import { DEFAULT_GAME, newGame, rules } from "./content";
import { unitAbilities, unitMatchups } from "./unitFacts";

const start = newGame({ ...DEFAULT_GAME, seed: 1 });
const redhold = start.cities.c1!;
const choice = (id: string, state = start) => cityChoices(state, rules, state.cities.c1!).find((c) => c.id === id);

describe("city choices", () => {
  it("tell what can be built now and which technology is missing", () => {
    expect(cityChoices(start, rules, redhold).filter((c) => c.lack === null && !c.isWonder).map((c) => c.id)).toEqual(["infantry", "settlers"]);
    expect(choice("cavalry")).toMatchObject({ lack: "needs Horsemanship", techId: "horsemanship" });
    // Hussars belong to the other civilization.
    expect(choice("hussars")).toBeUndefined();
  });

  it("name missing resources without offering research", () => {
    const state = { ...start, map: { ...start.map, resources: {} }, research: { ...start.research, p1: { known: ["horsemanship"], current: null, progress: 0 } } };
    expect(choice("cavalry", state)).toMatchObject({ lack: "needs Horses" });
    expect(choice("cavalry", state)?.techId).toBeUndefined();
  });

  it("count the points already collected", () => {
    // Redhold makes 5 points per turn; infantry costs 6.
    expect(choice("infantry")?.turns).toBe(2);
    expect(choice("infantry", { ...start, cities: { ...start.cities, c1: { ...redhold, progress: 3 } } })?.turns).toBe(1);
    expect([turnsText(null), turnsText(1), turnsText(2)]).toEqual(["–", "1 turn", "2 turns"]);
  });
});

describe("unit facts", () => {
  const type = (id: string) => rules.units.unitTypes.find((t) => t.id === id)!;

  it("list strengths and weaknesses by enemy class", () => {
    expect(unitMatchups(rules, type("anti_tank"))).toEqual({ strong: ["armor +60%"], weak: [] });
    expect(unitMatchups(rules, type("cavalry"))).toEqual({ strong: ["artillery +25%"], weak: ["armor −40%"] });
  });

  it("list special abilities and needed resources", () => {
    expect(unitAbilities(type("pioneers"))).toEqual(["builds fortifications", "builds supply depots"]);
    expect(unitAbilities(type("heavy_tank"))).toEqual(["needs Oil and Iron"]);
    expect(unitAbilities(type("artillery"))).toEqual(["fires over 2 hexes", "needs Iron"]);
  });
});
