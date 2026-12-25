import { describe, expect, it } from "vitest";
import twinRivers from "@empire/data/scenarios/twin-rivers.json";
import { cityAt } from "./cities";
import { hexDistance, offsetToHex } from "./hex";
import { generateScenario } from "./mapgen";
import { accessibleResources } from "./resources";
import { loadScenario, type ScenarioDefinition } from "./scenario";
import { testRules as rules } from "./testing";

const { players } = twinRivers as unknown as ScenarioDefinition;
const SIZES = [
  { width: 14, height: 8 },
  { width: 16, height: 10 },
  { width: 22, height: 14 },
  { width: 30, height: 18 },
];
const samples = SIZES.flatMap((size) => Array.from({ length: 50 }, (_, seed) => ({ ...size, seed })));

describe("random maps", () => {
  it("always load as valid scenarios with both sides in reach of the strategic resources", () => {
    for (const options of samples) {
      const { map, scenario } = generateScenario(options, players);
      const state = loadScenario(scenario, map, rules);
      for (const player of ["p1", "p2"]) {
        const access = accessibleResources(state, rules, player);
        for (const id of ["horses", "iron", "oil"]) expect(access.has(id), `${map.id} ${player} ${id}`).toBe(true);
      }
      const cities = Object.values(state.cities);
      for (const a of cities) for (const b of cities) if (a !== b) expect(hexDistance(a.hex, b.hex)).toBeGreaterThanOrEqual(rules.cities.minCityDistance);
    }
  });

  it("are point-symmetric", () => {
    for (const options of samples) {
      const { map, scenario } = generateScenario(options, players);
      const flipped = [...map.rows].reverse().map((line) => [...line].reverse().join(""));
      expect(flipped).toEqual(map.rows);
      const state = loadScenario(scenario, map, rules);
      const capital = scenario.cities[0]!.at;
      const opposite = cityAt(state, offsetToHex({ col: map.width - 1 - capital[0], row: map.height - 1 - capital[1] }));
      expect(opposite).toMatchObject({ ownerId: "p2", capital: true });
    }
  });

  it("depend only on the seed", () => {
    const options = { width: 22, height: 14, seed: 7 };
    expect(generateScenario(options, players)).toEqual(generateScenario(options, players));
    expect(generateScenario({ ...options, seed: 8 }, players).map.rows).not.toEqual(generateScenario(options, players).map.rows);
  });

  it("reject sizes that cannot be mirrored", () => {
    expect(() => generateScenario({ width: 22, height: 13, seed: 1 }, players)).toThrow(/even/);
  });
});
