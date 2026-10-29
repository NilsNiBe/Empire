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
});
