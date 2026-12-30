import { describe, expect, it } from "vitest";
import { rules } from "./content";
import { describeEvent } from "./eventText";
import { settledGame } from "./testGame";

const initialState = settledGame();

describe("describeEvent", () => {
  it("names the captured city and the new owner", () => {
    const event = { type: "cityCaptured", cityId: "c4", capital: false, previousOwnerId: "p2", newOwnerId: "p1" } as const;
    expect(describeEvent(event, initialState, rules)).toBe("Red captured Eastmere.");
  });

  it("points out a captured capital", () => {
    const event = { type: "cityCaptured", cityId: "c1", capital: true, previousOwnerId: "p1", newOwnerId: "p2" } as const;
    expect(describeEvent(event, initialState, rules)).toBe("Blue captured Redhold, the capital of Red.");
  });

  it("announces defeat and victory", () => {
    const defeated = { type: "playerDefeated", playerId: "p2", byPlayerId: "p1" } as const;
    expect(describeEvent(defeated, initialState, rules)).toBe("Blue has no city left and is defeated.");
    expect(describeEvent({ type: "capitalMoved", playerId: "p2", cityId: "c4" }, initialState, rules)).toBe("Blue governs from Eastmere now, the new capital.");
    expect(describeEvent({ type: "epochReached", playerId: "p1", epoch: 3 }, initialState, rules)).toBe("Red enters a new age: Middle Ages.");
    expect(describeEvent({ type: "gameWon", winnerId: "p1", condition: "conquest" }, initialState, rules)).toBe(
      "Red wins the game by conquest!",
    );
  });
});
