import { describe, expect, it } from "vitest";
import { createMemorySaveStorage } from "../platform/memorySaveStorage";
import { initialState } from "./content";
import { AUTOSAVE_ID, defaultSaveName, exportGame, importGame, restoreGame, storeGame } from "./saves";

const slot = { id: AUTOSAVE_ID, name: "Autosave", autosave: true };

describe("storeGame / restoreGame", () => {
  it("stores the state with list metadata and restores it unchanged", async () => {
    const storage = createMemorySaveStorage();
    const info = await storeGame(storage, initialState, initialState.map.id, slot, new Date("2026-10-29T20:00:00Z"));
    expect(info).toEqual({ ...slot, savedAt: "2026-10-29T20:00:00.000Z", turn: 1, currentPlayerName: "Red" });
    expect(await restoreGame(storage, AUTOSAVE_ID)).toEqual({ ok: true, state: initialState, mods: [] });
  });

  it("explains missing, damaged and too new saves", async () => {
    const storage = createMemorySaveStorage();
    expect(await restoreGame(storage, "nope")).toEqual({ ok: false, message: "This save no longer exists." });

    const meta = { ...slot, savedAt: "x", turn: 1, currentPlayerName: "Red" };
    await storage.save(meta, "{broken");
    expect(await restoreGame(storage, AUTOSAVE_ID)).toMatchObject({ message: expect.stringMatching(/damaged/) });

    await storage.save(meta, JSON.stringify({ formatVersion: 99 }));
    expect(await restoreGame(storage, AUTOSAVE_ID)).toMatchObject({ message: expect.stringMatching(/newer version/) });
  });
});

describe("play by file", () => {
  it("exports a save file that imports to the same game", () => {
    const file = exportGame(initialState, initialState.map.id, [], new Date("2026-10-30T10:00:00Z"));
    expect(file.name).toBe("empire-turn-1-red.json");
    expect(importGame(file.content)).toEqual({ ok: true, state: initialState, mods: [] });
    expect(importGame("nonsense")).toMatchObject({ ok: false, message: expect.stringMatching(/damaged/) });
  });
});

describe("defaultSaveName", () => {
  it("names the turn and the player to move", () => {
    expect(defaultSaveName(initialState)).toBe("Turn 1 – Red");
  });
});
