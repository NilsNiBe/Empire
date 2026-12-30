import { describe, expect, it } from "vitest";
import { suggestCityName } from "@empire/engine";
import { DEFAULT_GAME, displayFor, MAP_CHOICES, newGame, RANDOM_CIVILIZATION, rules } from "./content";

describe("new games", () => {
  it("start on every map, for the same seed always the same", () => {
    for (const { id, size } of MAP_CHOICES) {
      const game = newGame({ ...DEFAULT_GAME, map: id, seed: 5 });
      expect(game.map.width).toBe(size?.width ?? 20);
      expect(newGame({ ...DEFAULT_GAME, map: id, seed: 5 })).toEqual(game);
      expect(game.cities).toEqual({});
      expect(Object.values(game.units).map((u) => [u.ownerId, u.typeId])).toEqual([["p1", "settlers"], ["p2", "settlers"]]);
    }
  });

  it("set opponent and difficulty", () => {
    const hard = newGame({ ...DEFAULT_GAME, map: "small", difficulty: "hard" });
    expect(hard.difficulty).toBe("hard");
    expect(hard.players.map((p) => p.controller ?? "human")).toEqual(["human", "ai"]);
    const sides = DEFAULT_GAME.sides.map((s) => ({ ...s, controller: "human" as const }));
    expect(newGame({ ...DEFAULT_GAME, sides }).players[1]!.controller).toBe("human");
  });

  it("let every player choose a color and a civilization, or draw one nobody has", () => {
    const sides = [
      { controller: "human", civilizationId: "norvalders", color: "Teal" },
      ...["Red", "Black", "Purple"].map((color) => ({ controller: "ai" as const, civilizationId: RANDOM_CIVILIZATION, color })),
    ] as const;
    for (let seed = 0; seed < 20; seed++) {
      const game = newGame({ ...DEFAULT_GAME, map: "huge", sides, seed });
      expect(game.players.map((p) => p.name)).toEqual(["Teal", "Red", "Black", "Purple"]);
      expect(new Set(game.players.map((p) => p.civilizationId)).size).toBe(4);
      expect(suggestCityName(game, rules)).toBe("Norvald");
      expect(Object.values(displayFor(game.players).playerColors)).toHaveLength(4);
    }
    // Maps have room for a limited number of players.
    expect(newGame({ ...DEFAULT_GAME, sides }).players).toHaveLength(2);
  });

  it("roll different seeds when none is given", () => {
    expect(newGame().rngState).not.toBe(newGame().rngState);
  });
});
