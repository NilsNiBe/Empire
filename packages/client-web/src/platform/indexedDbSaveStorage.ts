import { sortNewestFirst, type SaveSlotInfo, type SaveStorage } from "./SaveStorage";

const DB_NAME = "empire-reimagined";
const DB_VERSION = 1;
const STORE = "saves";

type SaveRecord = { id: string; info: SaveSlotInfo; data: string };

/** Browser save storage in IndexedDB. `factory` is injectable for tests. */
export function createIndexedDbSaveStorage(factory: IDBFactory = indexedDB): SaveStorage {
  let dbPromise: Promise<IDBDatabase> | null = null;
  const db = () => (dbPromise ??= openDatabase(factory));

  async function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
    const database = await db();
    return new Promise<T>((resolve, reject) => {
      const tx = database.transaction(STORE, mode);
      const request = work(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(request.result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  }

  return {
    async list() {
      const records = await run<SaveRecord[]>("readonly", (store) => store.getAll());
      return sortNewestFirst(records.map((r) => r.info));
    },
    async save(info, data) {
      await run("readwrite", (store) => store.put({ id: info.id, info, data } satisfies SaveRecord));
    },
    async load(id) {
      const record = await run<SaveRecord | undefined>("readonly", (store) => store.get(id));
      return record?.data ?? null;
    },
    async remove(id) {
      await run("readwrite", (store) => store.delete(id));
    },
  };
}

function openDatabase(factory: IDBFactory): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = factory.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE)) {
        request.result.createObjectStore(STORE, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
