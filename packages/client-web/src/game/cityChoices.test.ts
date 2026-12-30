import { describe, expect, it } from "vitest";
import { cityChoices, turnsText } from "./cityChoices";
import { cityFood } from "@empire/engine";
import { rules } from "./content";
import { fieldsText, growthText, yieldText } from "./populationText";
import { settledGame } from "./testGame";
import { unitAbilities, unitMatchups } from "./unitFacts";

const start = settledGame();
const redhold = start.cities.c1!;
const choice = (id: string, state = start) => cityChoices(state, rules, state.cities.c1!).find((c) => c.id === id);

describe("city choices", () => {
  it("tell what can be built now and which technology is missing", () => {
    expect(cityChoices(start, rules, redhold).filter((c) => c.lack === null && c.kind === "unit").map((c) => c.id)).toEqual(["settlers", "infantry"]);
    expect(choice("cavalry")).toMatchObject({ lack: "needs Cavalry Tactics", techId: "cavalry_tactics" });
    // Neither what is outdated nor what lies more than one age ahead.
    expect(choice("warriors")).toBeUndefined();
    expect(choice("bomber")).toBeUndefined();
    const beginner = { ...start, research: {} };
    expect(choice("spearmen", beginner)).toMatchObject({ lack: "needs Bronze Working" });
    expect(choice("knights", beginner)).toBeUndefined();
    // Hussars belong to the other civilization.
    expect(choice("hussars")).toBeUndefined();
  });

  it("name missing resources without offering research", () => {
    const state = { ...start, map: { ...start.map, resources: {} }, research: { ...start.research, p1: { known: ["cavalry_tactics"], current: null, progress: 0 } } };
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
    expect(growthText(city, cityFood(start, rules, city))).toMatch(/^size 3 in \d+ turns?$/);
    const large = { ...city, population: rules.cities.maxPopulation };
    expect(growthText(large, cityFood(start, rules, large))).toBe("full size");
    const besieged = { ...start, units: { x: besieger } };
    expect(growthText(city, cityFood(besieged, rules, city))).toBe("besieged, does not grow");
    // Settlers in a small city: when it will be large enough.
    const small = { ...city, population: 1 };
    const turns = cityFood(start, rules, small).turns!;
    expect(cityChoices(start, rules, small).find((c) => c.id === "settlers")!.note).toBe(`needs size 2, reached in ${turns} turns`);
    expect(cityChoices(besieged, rules, small).find((c) => c.id === "settlers")!.note).toBe("needs size 2, but the city does not grow");
    expect(cityChoices(start, rules, city).every((c) => c.note === undefined)).toBe(true);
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
    expect(unitMatchups(rules, type("cavalry"))).toEqual({ strong: ["archers +25%", "artillery +25%"], weak: ["spears and pikes −25%", "armor −40%"] });
  });

  it("list special abilities and needed resources", () => {
    expect(unitAbilities(type("pioneers"))).toEqual(["builds fortifications", "builds supply depots"]);
    expect(unitAbilities(type("heavy_tank"))).toEqual(["needs Oil and Iron"]);
    expect(unitAbilities(type("artillery"))).toEqual(["fires over 2 hexes", "needs Iron"]);
  });
});
