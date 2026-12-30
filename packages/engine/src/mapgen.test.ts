import { describe, expect, it } from "vitest";
import twinRivers from "@empire/data/scenarios/twin-rivers.json";
import { hexDistance, parseHexKey, type Hex } from "./hex";
import { getTile } from "./map";
import { generateScenario } from "./mapgen";
import { loadScenario, type ScenarioDefinition } from "./scenario";
import type { GameState } from "./state";
import { testRules as rules } from "./testing";

const { players } = twinRivers as unknown as ScenarioDefinition;
const SIZES = [
  { width: 14, height: 8 },
  { width: 16, height: 10 },
  { width: 22, height: 14 },
  { width: 30, height: 18 },
];
const samples = SIZES.flatMap((size) => Array.from({ length: 50 }, (_, seed) => ({ ...size, seed })));

/** Distance to the nearest deposit of the resource. */
const distanceTo = (state: GameState, from: Hex, resource: string) =>
  Math.min(...Object.entries(state.map.resources).filter(([, id]) => id === resource).map(([key]) => hexDistance(parseHexKey(key), from)));

describe("random maps", () => {
  it("always start with one group of settlers per side and the strategic resources nearby", () => {
    for (const options of samples) {
      const { map, scenario } = generateScenario(options, players);
      const state = loadScenario(scenario, map, rules);
      expect(state.cities).toEqual({});
      for (const player of ["p1", "p2"]) {
        const own = Object.values(state.units).filter((u) => u.ownerId === player);
        expect(own.map((u) => u.typeId)).toEqual(["settlers"]);
        for (const id of ["horses", "iron", "oil"]) expect(distanceTo(state, own[0]!.hex, id), `${map.id} ${player} ${id}`).toBeLessThanOrEqual(6);
        // The place itself is good enough for a capital.
        expect(getTile(state.map, own[0]!.hex)?.terrainId).toBe("plains");
      }
    }
  });

  it("are point-symmetric", () => {
    for (const options of samples) {
      const { map, scenario } = generateScenario(options, players);
      const flipped = [...map.rows].reverse().map((line) => [...line].reverse().join(""));
      expect(flipped).toEqual(map.rows);
      const [red, blue] = scenario.units;
      expect(blue!.at).toEqual([map.width - 1 - red!.at[0], map.height - 1 - red!.at[1]]);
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
            const settlers = Object.values(state.units).find((u) => u.ownerId === id)!;
            for (const r of ["horses", "iron", "oil"]) expect(distanceTo(state, settlers.hex, r), `${map.id} ${id} ${r}`).toBeLessThanOrEqual(5);
            const land = [1, 2, 3].map((radius) =>
              state.map.tiles
                .filter((t) => hexDistance(t.hex, settlers.hex) === radius)
                .map((t) => t.terrainId)
                .sort()
                .join(),
            );
            return land;
          });
          expect(new Set(homes.map((h) => JSON.stringify(h))).size, map.id).toBe(1);
          const starts = Object.values(state.units);
          for (const a of starts) for (const b of starts) if (a !== b) expect(hexDistance(a.hex, b.hex)).toBeGreaterThanOrEqual(7);
        }
      }
    }
    expect(() => generateScenario({ width: 18, height: 12, seed: 1 }, names.slice(0, 3))).toThrow(/at least/);
  });

  it("reject sizes that cannot be mirrored", () => {
    expect(() => generateScenario({ width: 22, height: 13, seed: 1 }, players)).toThrow(/even/);
  });
});
