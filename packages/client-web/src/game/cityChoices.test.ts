import { describe, expect, it } from "vitest";
import { cityChoices, turnsText } from "./cityChoices";
import { cityFood } from "@empire/engine";
import { DEFAULT_GAME, newGame, rules } from "./content";
import { fieldsText, growthText, yieldText } from "./populationText";
import { unitAbilities, unitMatchups } from "./unitFacts";

const start = newGame({ ...DEFAULT_GAME, seed: 1 });
const redhold = start.cities.c1!;
const choice = (id: string, state = start) => cityChoices(state, rules, state.cities.c1!).find((c) => c.id === id);

describe("city choices", () => {
  it("tell what can be built now and which technology is missing", () => {
    expect(cityChoices(start, rules, redhold).filter((c) => c.lack === null && c.kind === "unit").map((c) => c.id)).toEqual(["infantry", "settlers"]);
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
    // Redhold makes 6 points per turn; settlers cost 10.
    expect(choice("settlers")?.turns).toBe(2);
    expect(choice("settlers", { ...start, cities: { ...start.cities, c1: { ...redhold, progress: 4 } } })?.turns).toBe(1);
    expect([turnsText(null), turnsText(1), turnsText(2)]).toEqual(["–", "1 turn", "2 turns"]);
  });
});

describe("population in words", () => {
  const city = { ...redhold, population: 2 };
  const besieger = { ...Object.values(start.units)[0]!, id: "x", ownerId: "p2", typeId: "infantry", hex: { q: redhold.hex.q + 1, r: redhold.hex.r } };

  it("tells when a city grows or why it does not", () => {
    expect(growthText(cityFood(start, rules, city))).toMatch(/^grows in \d+ turns?$/);
    expect(growthText(cityFood(start, rules, { ...city, population: 6 }))).toBe("full size");
    expect(growthText(cityFood({ ...start, units: { x: besieger } }, rules, city))).toBe("besieged, does not grow");
  });

  it("names the fields and what they give", () => {
    expect(fieldsText(start, rules, city)).toMatch(/^\d \w+/);
    const terrain = (id: string) => rules.terrain.terrains.find((t) => t.id === id)!;
    expect(["plains", "forest", "hills", "desert"].map((id) => yieldText(terrain(id)))).toEqual([
      "+2 food",
      "+1 production, +1 food",
      "+1 production",
      "nothing",
    ]);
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
