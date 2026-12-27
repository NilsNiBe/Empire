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

  it("give three or four players the same home, facing the middle", () => {
    const names = ["p1", "p2", "p3", "p4"].map((id) => ({ id, name: id }));
    for (const count of [3, 4]) {
      for (const [width, height] of [[24, 16], [30, 18], [36, 22]] as const) {
        if (count === 4 && width < 30) continue;
        for (let seed = 0; seed < 25; seed++) {
          const { map, scenario } = generateScenario({ width, height, seed }, names.slice(0, count));
          const state = loadScenario(scenario, map, rules);
          const homes = names.slice(0, count).map(({ id }) => {
            for (const r of ["horses", "iron", "oil"]) expect(accessibleResources(state, rules, id).has(r), `${map.id} ${id} ${r}`).toBe(true);
            const capital = Object.values(state.cities).find((c) => c.ownerId === id && c.capital)!;
            const land = [1, 2, 3].map((radius) =>
              state.map.tiles
                .filter((t) => hexDistance(t.hex, capital.hex) === radius)
                .map((t) => t.terrainId)
                .sort()
                .join(),
            );
            return land;
          });
          expect(new Set(homes.map((h) => JSON.stringify(h))).size, map.id).toBe(1);
          const capitals = Object.values(state.cities).filter((c) => c.capital);
          for (const a of capitals) for (const b of capitals) if (a !== b) expect(hexDistance(a.hex, b.hex)).toBeGreaterThanOrEqual(7);
          for (const a of Object.values(state.cities)) for (const b of Object.values(state.cities)) if (a !== b) expect(hexDistance(a.hex, b.hex)).toBeGreaterThanOrEqual(rules.cities.minCityDistance);
        }
      }
    }
    expect(() => generateScenario({ width: 18, height: 12, seed: 1 }, names.slice(0, 3))).toThrow(/at least/);
  });

  it("reject sizes that cannot be mirrored", () => {
    expect(() => generateScenario({ width: 22, height: 13, seed: 1 }, players)).toThrow(/even/);
  });
});
