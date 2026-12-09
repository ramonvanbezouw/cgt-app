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

/**
 * Replaces every record and changes `kv` values in one transaction, so either all of it is
 * stored or none of it. Used where records and their encryption metadata must stay in step.
 */
export async function idbCommit(change: {
  records: [string, unknown][];
  put?: [string, unknown][];
  delete?: string[];
}): Promise<void> {
  const db = await open();
  const tx = db.transaction(['kv', 'records'], 'readwrite');
  const records = tx.objectStore('records');
  const kv = tx.objectStore('kv');
  const finished = done(tx);
  try {
    records.clear();
    for (const [k, v] of change.records) records.put(v, k);
    for (const [k, v] of change.put ?? []) kv.put(v, k);
    for (const k of change.delete ?? []) kv.delete(k);
  } catch (e) {
    // A put can throw synchronously (e.g. a value that can't be stored); undo all of it.
    tx.abort();
    finished.catch(() => undefined);
    throw e;
  }
  return finished;
}

export async function idbClearAll(): Promise<void> {
  const db = await open();
  const tx = db.transaction(['kv', 'records'], 'readwrite');
  tx.objectStore('kv').clear();
  tx.objectStore('records').clear();
  return done(tx);
}
