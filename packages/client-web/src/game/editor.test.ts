import { describe, expect, it } from "vitest";
import { getTile, offsetToHex, unitsAt } from "@empire/engine";
import { rules } from "./content";
import { addUnit, blankDraft, draftToState, exportDraft, paintTerrain, removeUnit, toggleCity, toggleResource, validateDraft } from "./editor";

const players = [
  { id: "p1", name: "Red" },
  { id: "p2", name: "Blue" },
];

describe("scenario editor", () => {
  it("paints terrain and keeps city tiles and cities in sync", () => {
    let draft = blankDraft(6, 4, players);
    draft = paintTerrain(draft, [1, 1], "f");
    expect(draft.map.rows[1]).toBe(".f....");
    draft = toggleCity(draft, [2, 2], "p1", "Alpha");
    expect(draft.map.rows[2]).toBe("..C...");
    expect(draft.scenario.cities).toEqual([{ id: "c1", name: "Alpha", ownerId: "p1", at: [2, 2], capital: true }]);
    draft = paintTerrain(draft, [2, 2], "h");
    expect(draft.scenario.cities).toEqual([]);
  });

  it("makes only the first city of a player its capital and removes cities on a second click", () => {
    let draft = toggleCity(blankDraft(8, 2, players), [0, 0], "p1", "A");
    draft = toggleCity(draft, [5, 0], "p1", "B");
    expect(draft.scenario.cities.map((c) => c.capital)).toEqual([true, false]);
    draft = toggleCity(draft, [0, 0], "p1", "A");
    expect(draft.scenario.cities.map((c) => c.name)).toEqual(["B"]);
    expect(draft.map.rows[0]![0]).toBe(".");
  });

  it("places and removes units and resources", () => {
    let draft = addUnit(blankDraft(4, 2, players), [1, 0], "p1", "infantry");
    draft = addUnit(draft, [1, 0], "p1", "tank");
    draft = removeUnit(draft, [1, 0]);
    expect(draft.scenario.units).toEqual([{ ownerId: "p1", typeId: "infantry", at: [1, 0] }]);
    draft = toggleResource(draft, [3, 1], "oil");
    expect(draft.map.resources).toEqual([{ at: [3, 1], id: "oil" }]);
    expect(toggleResource(draft, [3, 1], "oil").map.resources).toEqual([]);
  });

  it("validates with the engine and still draws invalid drafts", () => {
    let draft = toggleCity(blankDraft(6, 2, players), [0, 0], "p1", "A");
    draft = addUnit(draft, [3, 0], "p1", "infantry");
    expect(validateDraft(draft, rules)).toBeNull();
    const broken = { ...draft, map: { ...draft.map, rows: ["C.....", "C....."] } };
    expect(validateDraft(broken, rules)).toMatch(/has no city/);
    const state = draftToState(broken, rules);
    expect(getTile(state.map, offsetToHex({ col: 0, row: 1 }))?.terrainId).toBe("city");
    expect(unitsAt(state, offsetToHex({ col: 3, row: 0 }))).toHaveLength(1);
  });

  it("exports the definitions as JSON files", () => {
    const { map, scenario } = exportDraft(toggleCity(blankDraft(3, 2, players), [1, 1], "p2", "Z"));
    expect(JSON.parse(map).rows).toEqual(["...", ".C."]);
    expect(JSON.parse(scenario).cities[0].name).toBe("Z");
  });
});
