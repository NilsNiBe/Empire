import { describe, expect, it } from "vitest";
import { DEFAULT_GAME, MAP_CHOICES, newGame } from "./content";

describe("new games", () => {
  it("start on every map, for the same seed always the same", () => {
    for (const { id, size } of MAP_CHOICES) {
      const game = newGame({ ...DEFAULT_GAME, map: id, seed: 5 });
      expect(game.map.width).toBe(size?.width ?? 20);
      expect(newGame({ ...DEFAULT_GAME, map: id, seed: 5 })).toEqual(game);
    }
  });

  it("set opponent and difficulty", () => {
    const hard = newGame({ map: "small", opponent: "ai", unexplored: true, difficulty: "hard" });
    expect(hard.difficulty).toBe("hard");
    expect(hard.players.map((p) => p.controller ?? "human")).toEqual(["human", "ai"]);
    expect(newGame({ ...DEFAULT_GAME, opponent: "human" }).players[1]!.controller).toBe("human");
  });

  it("roll different seeds when none is given", () => {
    expect(newGame().rngState).not.toBe(newGame().rngState);
  });
});
