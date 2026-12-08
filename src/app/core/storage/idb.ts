/**
 * Minimal promise wrapper around IndexedDB. Everything Cogito stores lives here, on the device.
 * Two object stores:
 *  - `kv`: small named values (settings, encryption metadata)
 *  - `records`: user data (entries, tags), each either plain or encrypted
 */
const DB_NAME = 'cogito';
const DB_VERSION = 1;

export type StoreName = 'kv' | 'records';

let dbPromise: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
        if (!db.objectStoreNames.contains('records')) db.createObjectStore('records');
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromise;
}

function wrap<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function done(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export async function idbGet<T>(store: StoreName, key: string): Promise<T | undefined> {
  const db = await open();
  return wrap(db.transaction(store).objectStore(store).get(key)) as Promise<T | undefined>;
}

export async function idbPut(store: StoreName, key: string, value: unknown): Promise<void> {
  const db = await open();
  const tx = db.transaction(store, 'readwrite');
  tx.objectStore(store).put(value, key);
  return done(tx);
}

export async function idbDelete(store: StoreName, key: string): Promise<void> {
  const db = await open();
  const tx = db.transaction(store, 'readwrite');
  tx.objectStore(store).delete(key);
  return done(tx);
}

export async function idbEntries<T>(store: StoreName): Promise<[string, T][]> {
  const db = await open();
  const os = db.transaction(store).objectStore(store);
  const [keys, values] = await Promise.all([wrap(os.getAllKeys()), wrap(os.getAll())]);
  return keys.map((k, i) => [String(k), values[i] as T]);
}

/** Replaces the whole content of a store in one transaction. */
export async function idbReplaceAll(store: StoreName, items: [string, unknown][]): Promise<void> {
  const db = await open();
  const tx = db.transaction(store, 'readwrite');
  const os = tx.objectStore(store);
  os.clear();
  for (const [k, v] of items) os.put(v, k);
  return done(tx);
}

export async function idbClearAll(): Promise<void> {
  const db = await open();
  const tx = db.transaction(['kv', 'records'], 'readwrite');
  tx.objectStore('kv').clear();
  tx.objectStore('records').clear();
  return done(tx);
}
