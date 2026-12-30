import { describe, expect, it } from "vitest";
import unitRules from "@empire/data/units.json";
import { getUnitType, RuleError, validateUnitRules, type UnitRules } from "./units";

describe("unit data", () => {
  it("units.json is consistent", () => {
    expect(validateUnitRules(unitRules)).toEqual([]);
  });

  it("matches the space costs from design doc 3.3", () => {
    const space = Object.fromEntries(unitRules.unitTypes.map((t) => [t.id, t.spaceCost]));
    expect(space).toMatchObject({ infantry: 2, pioneers: 2, cavalry: 3, artillery: 4, tank: 4, heavy_tank: 6, settlers: 2, grenadiers: 2, hussars: 3, anti_tank: 3, mechanized_infantry: 3, rangers: 2, guards: 2, lancers: 3, yeomen: 2, destroyer: 4, battleship: 6, fighter: 2, bomber: 3 });
    expect(unitRules.hexCapacity).toBe(12);
  });
});

describe("validateUnitRules", () => {
  const base = getUnitType(unitRules, "infantry");

  it("reports duplicates and oversized units", () => {
    const bad: UnitRules = { hexCapacity: 12, unitTypes: [base, { ...base }, { ...base, id: "huge", spaceCost: 13 }] };
    const problems = validateUnitRules(bad);
    expect(problems).toContain('Duplicate unit type "infantry"');
    expect(problems).toContain("huge: spaceCost exceeds hexCapacity");
  });
});

describe("getUnitType", () => {
  it("finds known types and throws for unknown ones", () => {
    expect(getUnitType(unitRules, "artillery").rangedAttack).toBe(8);
    expect(() => getUnitType(unitRules, "zeppelin")).toThrow(RuleError);
  });
});
