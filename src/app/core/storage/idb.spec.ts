import { IDBFactory } from 'fake-indexeddb';
import {
  SCHEMA_KEY,
  SCHEMA_VERSION,
  StorageClosedError,
  idbGet,
  idbPut,
  onBeforeStorageClose,
  resetStorageForTests,
  storageProblem,
  storageReady,
  track,
} from './idb';

/** Opens the database the way a newer copy of the app in another tab would. */
function openNewer(version: number): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('cogito', version);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

describe('idb', () => {
  const realFactory = globalThis.indexedDB;

  beforeEach(() => {
    // A database of its own per test, so upgrades here don't touch other specs.
    globalThis.indexedDB = new IDBFactory();
    resetStorageForTests();
  });

  afterEach(() => {
    globalThis.indexedDB = realFactory;
    resetStorageForTests();
  });

  it('marks a new database with the current data version', async () => {
    expect(await storageReady()).toBe(true);
    expect(await idbGet('kv', SCHEMA_KEY)).toBe(SCHEMA_VERSION);
    expect(storageProblem()).toBeNull();
  });

  it('adds the marker to a database made before it existed', async () => {
    await storageReady();
    const db = await openNewer(1);
    const tx = db.transaction('kv', 'readwrite');
    tx.objectStore('kv').delete(SCHEMA_KEY);
    await new Promise((r) => (tx.oncomplete = r));
    db.close();
    resetStorageForTests();

    expect(await storageReady()).toBe(true);
    expect(await idbGet('kv', SCHEMA_KEY)).toBe(SCHEMA_VERSION);
  });

  it('refuses data written by a newer version', async () => {
    await storageReady();
    await idbPut('kv', SCHEMA_KEY, SCHEMA_VERSION + 1);
    resetStorageForTests();

    expect(await storageReady()).toBe(false);
    expect(storageProblem()).toBe('newer');
  });

  it('refuses a database upgraded by a newer version', async () => {
    (await openNewer(2)).close();
    expect(await storageReady()).toBe(false);
    expect(storageProblem()).toBe('newer');
  });

  it('saves pending writes, then lets go when another tab upgrades', async () => {
    await storageReady();
    const off = onBeforeStorageClose(() => {
      // A draft flush: async work first, then the write.
      void track(new Promise((r) => setTimeout(r, 20)).then(() => idbPut('kv', 'draft', 'kept')));
    });

    const newer = await openNewer(2);
    expect(storageProblem()).toBe('closed');
    await expect(idbGet('kv', 'draft')).rejects.toBeInstanceOf(StorageClosedError);

    const tx = newer.transaction('kv');
    const req = tx.objectStore('kv').get('draft');
    expect(await new Promise((r) => (req.onsuccess = () => r(req.result)))).toBe('kept');
    newer.close();
    off();
  });
});
