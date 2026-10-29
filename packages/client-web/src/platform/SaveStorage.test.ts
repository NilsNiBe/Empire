import { IDBFactory } from "fake-indexeddb";
import { describe, expect, it } from "vitest";
import { createIndexedDbSaveStorage } from "./indexedDbSaveStorage";
import { createMemorySaveStorage } from "./memorySaveStorage";
import type { SaveSlotInfo, SaveStorage } from "./SaveStorage";

function info(id: string, savedAt: string): SaveSlotInfo {
  return { id, name: `Save ${id}`, savedAt, turn: 3, currentPlayerName: "Red", autosave: false };
}

/** Every SaveStorage implementation must pass the same contract. */
const implementations: [string, () => SaveStorage][] = [
  ["memory", createMemorySaveStorage],
  ["IndexedDB", () => createIndexedDbSaveStorage(new IDBFactory())],
];

describe.each(implementations)("SaveStorage contract: %s", (_name, create) => {
  it("saves, loads and lists newest first", async () => {
    const storage = create();
    await storage.save(info("a", "2026-10-29T10:00:00.000Z"), '{"a":1}');
    await storage.save(info("b", "2026-10-29T11:00:00.000Z"), '{"b":2}');
    expect(await storage.load("a")).toBe('{"a":1}');
    expect((await storage.list()).map((s) => s.id)).toEqual(["b", "a"]);
  });

  it("overwrites a slot with the same id", async () => {
    const storage = create();
    await storage.save(info("a", "2026-10-29T10:00:00.000Z"), "old");
    await storage.save(info("a", "2026-10-29T12:00:00.000Z"), "new");
    expect(await storage.load("a")).toBe("new");
    expect(await storage.list()).toHaveLength(1);
  });

  it("removes slots and returns null for missing ones", async () => {
    const storage = create();
    await storage.save(info("a", "2026-10-29T10:00:00.000Z"), "x");
    await storage.remove("a");
    expect(await storage.load("a")).toBeNull();
    expect(await storage.list()).toEqual([]);
  });
});
