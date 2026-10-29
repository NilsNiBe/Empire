import { sortNewestFirst, type SaveSlotInfo, type SaveStorage } from "./SaveStorage";

/** Non-persistent storage; used in tests and when IndexedDB is unavailable. */
export function createMemorySaveStorage(): SaveStorage {
  const slots = new Map<string, { info: SaveSlotInfo; data: string }>();
  return {
    async list() {
      return sortNewestFirst([...slots.values()].map((s) => s.info));
    },
    async save(info, data) {
      slots.set(info.id, { info, data });
    },
    async load(id) {
      return slots.get(id)?.data ?? null;
    },
    async remove(id) {
      slots.delete(id);
    },
  };
}
