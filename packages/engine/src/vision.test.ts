import { describe, expect, it } from "vitest";
import combatRules from "@empire/data/combat.json";
import cityRules from "@empire/data/cities.json";
import technologyRules from "@empire/data/technologies.json";
import terrainRules from "@empire/data/terrain.json";
import unitRules from "@empire/data/units.json";
import { checkBombard } from "./combat";
import { hexKey, offsetToHex } from "./hex";
import { loadMap } from "./map";
import { createGameState, placeUnit, type GameRules, type GameState } from "./state";
import { viewForPlayer, visibleHexes } from "./vision";

const rules: GameRules = {
  terrain: terrainRules,
  units: unitRules,
  combat: combatRules,
  cities: cityRules,
  technologies: technologyRules,
};
const col = (c: number) => offsetToHex({ col: c, row: 0 });

function row(terrain: string, red: [string, number][], blue: [string, number][] = []): GameState {
  const map = loadMap({ id: "row", name: "Row", width: terrain.length, height: 1, rows: [terrain], rivers: [] }, rules.terrain);
  let state = createGameState(map, [
    { id: "p1", name: "Red" },
    { id: "p2", name: "Blue" },
  ]);
  for (const [typeId, c] of red) state = placeUnit(state, rules, { ownerId: "p1", typeId, hex: col(c) });
  for (const [typeId, c] of blue) state = placeUnit(state, rules, { ownerId: "p2", typeId, hex: col(c) });
  return state;
}

const seenColumns = (state: GameState) => {
  const seen = visibleHexes(state, rules, "p1");
  return Array.from({ length: state.map.width }, (_, c) => c).filter((c) => seen.has(hexKey(col(c))));
};

describe("vision (design doc 7.1)", () => {
  it("sees as far as the unit's sight, further from hills", () => {
    expect(seenColumns(row("........", [["infantry", 0]]))).toEqual([0, 1, 2]);
    expect(seenColumns(row("h.......", [["infantry", 0]]))).toEqual([0, 1, 2, 3]);
    expect(seenColumns(row("........", [["cavalry", 0]]))).toEqual([0, 1, 2, 3]);
  });

  it("sees a mountain but not what lies behind it", () => {
    expect(seenColumns(row(".m......", [["cavalry", 0]]))).toEqual([0, 1]);
  });

  it("hides enemy units outside vision from the player's view", () => {
    const state = row("........", [["infantry", 0]], [["infantry", 2], ["infantry", 5]]);
    expect(Object.keys(viewForPlayer(state, rules, "p1").units)).toEqual(["u1", "u2"]);
    expect(Object.keys(state.units)).toEqual(["u1", "u2", "u3"]);
  });

  it("lets artillery fire only at targets someone sees", () => {
    const shortSighted: GameRules = {
      ...rules,
      units: { ...rules.units, unitTypes: rules.units.unitTypes.map((t) => (t.id === "artillery" ? { ...t, sight: 1 } : t)) },
    };
    const state = row("........", [["artillery", 0]], [["infantry", 2]]);
    expect(checkBombard(state, shortSighted, "u1", "u2")).toEqual({ ok: false, reason: "not-visible" });
    const spotted = placeUnit(state, rules, { ownerId: "p1", typeId: "infantry", hex: col(1) });
    expect(checkBombard(spotted, shortSighted, "u1", "u2")).toBeNull();
  });
});
