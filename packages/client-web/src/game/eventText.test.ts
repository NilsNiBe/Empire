import { describe, expect, it } from "vitest";
import { newGame, rules } from "./content";
import { describeEvent } from "./eventText";
import { DUEL } from "./testGame";

const initialState = newGame(DUEL);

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
    const defeated = { type: "playerDefeated", playerId: "p2", byPlayerId: "p1", cause: "capital-lost" } as const;
    expect(describeEvent(defeated, initialState, rules)).toBe("Blue lost the capital and is defeated.");
    expect(describeEvent({ type: "gameWon", winnerId: "p1", condition: "conquest" }, initialState, rules)).toBe(
      "Red wins the game by conquest!",
    );
  });
});
