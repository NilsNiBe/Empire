import { describe, expect, it } from "vitest";
import { DEFAULT_GAME, newGame, rules } from "./content";
import { describeCombat, formatRange } from "./combatText";

describe("describeCombat", () => {
  it("names both units and the outcome", () => {
    const text = describeCombat(
      {
        type: "combat",
        kind: "melee",
        attackerId: "u1",
        targetId: "u5",
        damageDealt: 4,
        damageTaken: null,
        targetDestroyed: true,
        attackerDestroyed: false,
      },
      newGame({ ...DEFAULT_GAME, map: "small", seed: 1 }),
      rules,
    );
    expect(text).toBe("Red Infantry attacked Red Tank for 4 damage, target destroyed, no counterattack.");
  });
});

describe("formatRange", () => {
  it("collapses equal bounds", () => {
    expect(formatRange(3, 3)).toBe("3");
    expect(formatRange(2, 4)).toBe("2–4");
  });
});
