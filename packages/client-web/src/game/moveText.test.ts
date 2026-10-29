import { describe, expect, it } from "vitest";
import { describeRejection } from "./moveText";

describe("describeRejection", () => {
  it("includes the numbers behind a rejection", () => {
    expect(describeRejection({ ok: false, reason: "too-far", cost: 5, movesLeft: 3 })).toBe(
      "Too far: needs 5 MP, 3 left.",
    );
    expect(describeRejection({ ok: false, reason: "no-space", needed: 4, free: 1 })).toBe(
      "Not enough space: needs 4, 1 free.",
    );
  });

  it("names every unit that blocks a group move", () => {
    const names: Record<string, string> = { u7: "Artillery", u8: "Infantry" };
    const text = describeRejection(
      {
        ok: false,
        reason: "units-blocked",
        blocked: [
          { unitId: "u7", problem: { ok: false, reason: "too-far", cost: 3, movesLeft: 2 } },
          { unitId: "u8", problem: { ok: false, reason: "unreachable" } },
        ],
      },
      (id) => names[id]!,
    );
    expect(text).toBe("Artillery: Too far: needs 3 MP, 2 left. Infantry: No path: enemy units block every route.");
  });
});
