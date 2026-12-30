import { describe, expect, it } from "vitest";
import blitz from "@empire/data/mods/blitz.json";
import { checkMod, applyMods, type Mod } from "./mods";
import { createSaveGame, parseSaveGame } from "./savegame";
import { createGameState } from "./state";
import { loadMap } from "./map";
import { getTechnology } from "./technology";
import { testRules as rules } from "./testing";
import { getUnitType } from "./units";

const blitzMod = blitz as unknown as Mod;

describe("mods (design doc 13, phase 5)", () => {
  it("replaces entries by id and single values, keeping the rest", () => {
    const { rules: modded, problems } = applyMods(rules, [blitzMod]);
    expect(problems).toEqual([]);
    expect(getUnitType(modded.units, "tank").movementPoints).toBe(6);
    expect(getTechnology(modded, "motorization")?.cost).toBe(75);
    expect(modded.economy.startingGold).toBe(40);
    // Untouched entries and sections stay as they were.
    expect(getUnitType(modded.units, "infantry")).toEqual(getUnitType(rules.units, "infantry"));
    expect(modded.units.unitTypes).toHaveLength(rules.units.unitTypes.length);
    expect(modded.combat).toBe(rules.combat);
  });

  it("adds new entries and reports inconsistent results", () => {
    const addsUnit: Mod = {
      id: "giants",
      name: "Giants",
      rules: { units: { unitTypes: [{ ...getUnitType(rules.units, "infantry"), id: "giant", name: "Giant", spaceCost: 20 }] } },
    };
    const { rules: modded, problems } = applyMods(rules, [addsUnit]);
    expect(modded.units.unitTypes.map((t) => t.id)).toContain("giant");
    expect(problems).toEqual([{ modId: "giants", problem: "giant: spaceCost exceeds hexCapacity" }]);
  });

  it("checks the shape of a mod file", () => {
    expect(checkMod(blitzMod, rules)).toEqual([]);
    expect(checkMod({ id: "x", name: "X", rules: { magic: {} } }, rules)).toEqual(['Unknown rules section "magic".']);
    expect(checkMod([], rules)).toEqual(["A mod must be a JSON object."]);
  });

  it("travels with the save game", () => {
    const map = loadMap({ id: "m", name: "M", width: 2, height: 1, rows: [".."], rivers: [] }, rules.terrain);
    const state = createGameState(map, [{ id: "p1", name: "Red" }]);
    const loaded = parseSaveGame(JSON.stringify(createSaveGame(state, "s", "x", [blitzMod])));
    expect(loaded.ok && loaded.save.mods).toEqual([blitzMod]);
  });
});
