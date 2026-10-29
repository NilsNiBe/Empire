import { describe, expect, it } from "vitest";
import { initialState, rules } from "./content";
import { describeEvent } from "./eventText";

describe("describeEvent", () => {
  it("names the captured city and the new owner", () => {
    const event = { type: "cityCaptured", cityId: "c4", previousOwnerId: "p2", newOwnerId: "p1" } as const;
    expect(describeEvent(event, initialState, rules)).toBe("Red captured Eastmere.");
  });

  it("points out a captured capital", () => {
    const event = { type: "cityCaptured", cityId: "c1", previousOwnerId: "p1", newOwnerId: "p2" } as const;
    expect(describeEvent(event, initialState, rules)).toBe("Blue captured Redhold, the capital of Red.");
  });
});
