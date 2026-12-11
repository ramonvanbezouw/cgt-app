/**
 * Minimal promise wrapper around IndexedDB. Everything Cogito stores lives here, on the device.
 * Two object stores:
 *  - `kv`: small named values (settings, encryption metadata)
 *  - `records`: user data (entries, tags), each either plain or encrypted
 */
import { signal } from '@angular/core';

const DB_NAME = 'cogito';

/**
 * The IndexedDB structure version. To change the structure, bump it and add a step to
 * `UPGRADES` below; each step runs once, in order, inside the browser's upgrade transaction.
 */
const DB_VERSION = 1;

/**
 * The version of the data stored inside, kept in `kv` under `SCHEMA_KEY`. Bump it when the
 * shape of stored values changes, so an older copy of the app (e.g. a tab left open) never
 * reads or overwrites data it doesn't understand.
 */
export const SCHEMA_VERSION = 1;
export const SCHEMA_KEY = 'schemaVersion';

/** Steps from version n-1 to n, indexed by n. */
const UPGRADES: Record<number, (db: IDBDatabase, tx: IDBTransaction) => void> = {
  1: (db, tx) => {
    if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
    if (!db.objectStoreNames.contains('records')) db.createObjectStore('records');
    tx.objectStore('kv').put(SCHEMA_VERSION, SCHEMA_KEY);
  },
};

export type StoreName = 'kv' | 'records';

/**
 * Why the database can't be used right now, shown full screen instead of the app:
 *  - `blocked`: an upgrade waits for Cogito to close in another tab
 *  - `closed`: another tab upgraded the database, so this one let go of it
 *  - `newer`: the data was written by a newer version of the app
 *  - `failed`: the browser wouldn't open the database at all
 */
export type StorageProblem = 'blocked' | 'closed' | 'newer' | 'failed';
export const storageProblem = signal<StorageProblem | null>(null);

/** Thrown by every call once the database was closed for another tab's upgrade. */
export class StorageClosedError extends Error {
  constructor() {
    super('The database was closed for an upgrade in another tab');
  }
}

/** How long a closing tab waits for its last writes before letting go (ms). */
const CLOSE_GRACE_MS = 1500;

let dbPromise: Promise<IDBDatabase> | null = null;
/** Resolves when the first open has to wait for another tab. */
let blocked: Promise<void> | null = null;
let closed = false;
const beforeClose = new Set<() => void | Promise<void>>();
const pending = new Set<Promise<unknown>>();

/**
 * Runs `flush` when the database is about to close because another tab upgrades it, so a
 * draft is still saved. Returns an unregister function.
 */
export function onBeforeStorageClose(flush: () => void | Promise<void>): () => void {
  beforeClose.add(flush);
  return () => beforeClose.delete(flush);
}

function open(): Promise<IDBDatabase> {
  if (closed) return Promise.reject(new StorageClosedError());
  if (!dbPromise) {
    let wasBlocked = false;
    let signalBlocked = () => {};
    blocked = new Promise((r) => (signalBlocked = r));
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (e) => {
        const db = req.result;
        const tx = req.transaction!;
        for (let v = e.oldVersion + 1; v <= DB_VERSION; v++) UPGRADES[v]?.(db, tx);
      };
      req.onblocked = () => {
        wasBlocked = true;
        storageProblem.set('blocked');
        signalBlocked();
      };
      req.onsuccess = () => {
        const db = req.result;
        db.onversionchange = () => void letGo(db);
        db.onclose = () => markClosed();
        if (wasBlocked) {
          // The app stopped starting up while it waited; start it again now the way is clear.
          location.reload();
          return;
        }
        resolve(db);
      };
      req.onerror = () => {
        storageProblem.set(req.error?.name === 'VersionError' ? 'newer' : 'failed');
        dbPromise = null;
        reject(req.error);
      };
    });
  }
  return dbPromise;
}

/** Another tab wants to upgrade: save what is pending, then close so it can go ahead. */
async function letGo(db: IDBDatabase): Promise<void> {
  if (closed) return;
  const flushes = [...beforeClose].map(async (f) => f());
  await Promise.race([
    Promise.allSettled(flushes).then(() => Promise.allSettled([...pending])),
    new Promise((r) => setTimeout(r, CLOSE_GRACE_MS)),
  ]);
  db.close();
  markClosed();
}

function markClosed(): void {
  closed = true;
  dbPromise = null;
  storageProblem.set('closed');
}

/**
 * Keeps track of a write in flight, so a tab closing for another tab's upgrade waits for it.
 * Callers that do async work first (like encrypting) can wrap the whole write.
 */
export function track<T>(p: Promise<T>): Promise<T> {
  pending.add(p);
  const drop = () => pending.delete(p);
  p.then(drop, drop);
  return p;
}

/**
 * Opens the database and checks the data version. Resolves false when the app can't go on
 * (see `storageProblem`); while blocked it stays false and the page reloads once unblocked.
 */
export async function storageReady(): Promise<boolean> {
  const opened = open();
  let db: IDBDatabase | void;
  try {
    db = await Promise.race([opened, blocked!]);
  } catch {
    return false;
  }
  if (!db) return false;
  const stored = await idbGet<number>('kv', SCHEMA_KEY);
  if (stored === undefined) {
    // Databases made before the marker existed hold version 1 data.
    await idbPut('kv', SCHEMA_KEY, SCHEMA_VERSION);
  } else if (typeof stored !== 'number' || stored > SCHEMA_VERSION) {
    storageProblem.set('newer');
    return false;
  }
  return true;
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
  return track(done(tx));
}

export async function idbDelete(store: StoreName, key: string): Promise<void> {
  const db = await open();
  const tx = db.transaction(store, 'readwrite');
  tx.objectStore(store).delete(key);
  return track(done(tx));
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
  return track(finished);
}

export async function idbClearAll(): Promise<void> {
  const db = await open();
  const tx = db.transaction(['kv', 'records'], 'readwrite');
  tx.objectStore('kv').clear();
  tx.objectStore('records').clear();
  tx.objectStore('kv').put(SCHEMA_VERSION, SCHEMA_KEY);
  return done(tx);
}

/** Forgets the open connection and any problem, as after a page reload. Tests only. */
export function resetStorageForTests(): void {
  dbPromise = null;
  blocked = null;
  closed = false;
  storageProblem.set(null);
}
