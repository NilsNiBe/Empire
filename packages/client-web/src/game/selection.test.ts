import { describe, expect, it } from "vitest";
import { addUnits, selectedUnits, selectUnit, toggleUnit } from "./selection";
import { initialState } from "./content";

describe("toggleUnit", () => {
  it("adds and removes units and keeps a valid focus", () => {
    let selection = toggleUnit(selectUnit("u1"), "u2");
    expect(selection).toEqual({ kind: "units", unitIds: ["u1", "u2"], focusId: "u2" });
    selection = toggleUnit(selection, "u2");
    expect(selection).toEqual({ kind: "units", unitIds: ["u1"], focusId: "u1" });
    expect(toggleUnit(selection, "u1")).toBeNull();
  });

  it("starts a new group from a hex or empty selection", () => {
    expect(toggleUnit(null, "u3")).toEqual(selectUnit("u3"));
  });
});

describe("addUnits", () => {
  it("replaces or extends the selection without duplicates", () => {
    expect(addUnits(selectUnit("u1"), ["u2", "u3"], false)).toEqual({
      kind: "units",
      unitIds: ["u2", "u3"],
      focusId: "u2",
    });
    expect(addUnits(selectUnit("u2"), ["u2", "u3"], true)).toEqual({
      kind: "units",
      unitIds: ["u2", "u3"],
      focusId: "u2",
    });
  });
});

describe("selectedUnits", () => {
  it("skips units that no longer exist", () => {
    const selection = addUnits(null, ["u1", "u999"], false);
    expect(selectedUnits(initialState, selection).map((u) => u.id)).toEqual(["u1"]);
  });
});
