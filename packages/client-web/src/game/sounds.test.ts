import type { CombatEvent } from "@empire/engine";
import { describe, expect, it } from "vitest";
import { soundFor } from "./sounds";

const fight: CombatEvent = {
  type: "combat",
  kind: "melee",
  attackerId: "u1",
  targetId: "u2",
  damageDealt: 3,
  damageTaken: 2,
  targetDestroyed: false,
  attackerDestroyed: false,
};

describe("sounds for events", () => {
  it("picks the most important one", () => {
    expect(soundFor([], "p1")).toBeNull();
    expect(soundFor([fight], "p1")).toBe("melee");
    expect(soundFor([{ ...fight, kind: "ranged" }], "p1")).toBe("ranged");
    expect(soundFor([fight, { ...fight, targetDestroyed: true }], "p1")).toBe("destroyed");
  });

  it("tells winning from losing", () => {
    expect(soundFor([{ type: "gameWon", winnerId: "p1", condition: "culture" }], "p1")).toBe("victory");
    expect(soundFor([{ type: "gameWon", winnerId: "p2", condition: "culture" }], "p1")).toBe("lost");
  });
});
