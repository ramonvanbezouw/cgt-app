import { Injectable, computed, signal } from '@angular/core';
import { idbClearAll, idbCommit, idbDelete, idbEntries, idbGet, idbPut } from './idb';
import {
  KeyParams,
  Sealed,
  checkVerifier,
  deriveKey,
  isSealed,
  makeVerifier,
  newKeyParams,
  open,
  seal,
} from './crypto';

interface LockMeta extends KeyParams {
  verifier: Sealed;
}

/** The records as they were just before the last backup import, stored as-is so it can be undone. */
interface ImportUndo {
  at: string;
  records: [string, unknown][];
}

const LOCK_KEY = 'lock';
const UNDO_KEY = 'importUndo';

export type VaultState = 'loading' | 'locked' | 'open';
/** Why the app is locked, shown on the lock screen so a lock never looks random. */
export type LockReason = 'start' | 'update' | 'background';
/** Set just before reloading for an update, read once on the next start. */
export const UPDATED_FLAG = 'cogito.updated';

/**
 * Owns all user data records and the optional pincode encryption. When a pincode is set,
 * every record is stored encrypted; the key only lives in memory while the app is unlocked.
 */
@Injectable({ providedIn: 'root' })
export class VaultService {
  private key: CryptoKey | null = null;
  private readonly _state = signal<VaultState>('loading');
  private readonly _hasPin = signal(false);
  /** Increments every time the vault opens, so stores know to (re)load. */
  private readonly _generation = signal(0);

  readonly state = this._state.asReadonly();
  readonly hasPin = this._hasPin.asReadonly();
  readonly generation = this._generation.asReadonly();
  readonly isOpen = computed(() => this._state() === 'open');
  readonly lockReason = signal<LockReason>('start');
  /** Keys of records that could not be decrypted. They are skipped and kept as they are. */
  readonly unreadable = signal<string[]>([]);
  /** When the last import happened, while it can still be undone. */
  readonly importUndoAt = signal<string | null>(null);

  private readonly beforeLock = new Set<() => void>();

  async init(): Promise<void> {
    const meta = await idbGet<LockMeta>('kv', LOCK_KEY);
    this._hasPin.set(!!meta);
    if (meta) {
      this.lockReason.set(consumeUpdatedFlag() ? 'update' : 'start');
      this._state.set('locked');
    } else {
      this.openVault();
    }
  }

  /** Returns false when the pincode is wrong. */
  async unlock(secret: string): Promise<boolean> {
    const meta = await idbGet<LockMeta>('kv', LOCK_KEY);
    if (!meta) {
      this.openVault();
      return true;
    }
    const key = await deriveKey(secret, meta);
    if (!(await checkVerifier(key, meta.verifier))) return false;
    this.key = key;
    this.openVault();
    return true;
  }

  /**
   * Runs `flush` right before the vault locks, while the key is still there. Screens with an
   * unsaved draft use it, so locking never drops the last edits. Returns an unregister function.
   */
  onBeforeLock(flush: () => void): () => void {
    this.beforeLock.add(flush);
    return () => this.beforeLock.delete(flush);
  }

  lock(reason: LockReason = 'background'): void {
    if (!this._hasPin()) return;
    // Flushes start their writes synchronously, so they still pick up the key cleared below.
    for (const flush of this.beforeLock) {
      try {
        flush();
      } catch {
        // A failing flush must never keep the app from locking.
      }
    }
    this.lockReason.set(reason);
    this.key = null;
    this._state.set('locked');
  }

  /**
   * All records that can be read. A record that fails to decrypt is skipped and listed in
   * `unreadable` instead of making everything else unreachable.
   */
  async readAll(): Promise<Map<string, unknown>> {
    return (await this.readEverything()).readable;
  }

  async read<T>(id: string): Promise<T | undefined> {
    const v = await idbGet<unknown>('records', id);
    return v === undefined ? undefined : ((await this.decode(v)) as T);
  }

  async write(id: string, value: unknown): Promise<void> {
    this.assertOpen();
    await idbPut('records', id, this.key ? await seal(this.key, value) : value);
  }

  async remove(id: string): Promise<void> {
    this.assertOpen();
    await idbDelete('records', id);
  }

  /**
   * Replaces every record, used by backup import. The records as they were are kept in the same
   * transaction, so the import can be undone once.
   */
  async replaceAll(items: Map<string, unknown>): Promise<void> {
    this.assertOpen();
    const encoded: [string, unknown][] = [];
    for (const [k, v] of items) encoded.push([k, this.key ? await seal(this.key, v) : v]);
    const undo: ImportUndo = {
      at: new Date().toISOString(),
      records: await idbEntries<unknown>('records'),
    };
    await idbCommit({ records: encoded, put: [[UNDO_KEY, undo]] });
    this.importUndoAt.set(undo.at);
    this._generation.update((g) => g + 1);
  }

  /** Puts back the records from just before the last import. */
  async undoImport(): Promise<boolean> {
    this.assertOpen();
    const undo = await idbGet<ImportUndo>('kv', UNDO_KEY);
    if (!undo) return false;
    await idbCommit({ records: undo.records, delete: [UNDO_KEY] });
    this.importUndoAt.set(null);
    this._generation.update((g) => g + 1);
    return true;
  }

  /** Forgets the undo copy of the last import. */
  async dropImportUndo(): Promise<void> {
    await idbDelete('kv', UNDO_KEY);
    this.importUndoAt.set(null);
  }

  /**
   * Sets or changes the pincode and re-encrypts all records with the new key. Records and the new
   * key's metadata are written in one transaction: a half-done change could make all data
   * unreadable. The import undo copy is dropped, since it is sealed with the old key.
   */
  async setPin(secret: string): Promise<void> {
    this.assertOpen();
    const { readable, raw } = await this.readEverything();
    const params = newKeyParams();
    const key = await deriveKey(secret, params);
    const encoded: [string, unknown][] = [];
    for (const [k, v] of readable) encoded.push([k, await seal(key, v)]);
    const meta: LockMeta = { ...params, verifier: await makeVerifier(key) };
    await idbCommit({
      records: [...encoded, ...raw],
      put: [[LOCK_KEY, meta]],
      delete: [UNDO_KEY],
    });
    this.key = key;
    this._hasPin.set(true);
    this.importUndoAt.set(null);
  }

  /** Removes the pincode and stores all records unencrypted again, in one transaction. */
  async removePin(): Promise<void> {
    this.assertOpen();
    const { readable, raw } = await this.readEverything();
    await idbCommit({ records: [...readable, ...raw], delete: [LOCK_KEY, UNDO_KEY] });
    this.key = null;
    this._hasPin.set(false);
    this.importUndoAt.set(null);
  }

  /** Deletes everything Cogito has stored on this device. */
  async wipe(): Promise<void> {
    await idbClearAll();
    this.key = null;
    this._hasPin.set(false);
    this.unreadable.set([]);
    this.importUndoAt.set(null);
    this.openVault();
  }

  /** Encrypts a value with the current key, if any (used for encrypted backups). */
  currentKey(): CryptoKey | null {
    return this.key;
  }

  async lockParams(): Promise<KeyParams | null> {
    const meta = await idbGet<LockMeta>('kv', LOCK_KEY);
    return meta ? { salt: meta.salt, iterations: meta.iterations } : null;
  }

  private openVault(): void {
    this._state.set('open');
    this._generation.update((g) => g + 1);
    void idbGet<ImportUndo>('kv', UNDO_KEY).then((u) => this.importUndoAt.set(u?.at ?? null));
  }

  /** Decodes every record; ones that fail are returned raw, so they can be kept as they are. */
  private async readEverything(): Promise<{
    readable: Map<string, unknown>;
    raw: [string, unknown][];
  }> {
    const readable = new Map<string, unknown>();
    const raw: [string, unknown][] = [];
    for (const [k, v] of await idbEntries<unknown>('records')) {
      try {
        readable.set(k, await this.decode(v));
      } catch {
        raw.push([k, v]);
      }
    }
    this.unreadable.set(raw.map(([k]) => k));
    return { readable, raw };
  }

  private async decode(v: unknown): Promise<unknown> {
    if (isSealed(v)) {
      if (!this.key) throw new Error('Vault is locked');
      return open(this.key, v);
    }
    return v;
  }

  private assertOpen(): void {
    if (this._state() !== 'open') throw new Error('Vault is locked');
  }
}

function consumeUpdatedFlag(): boolean {
  try {
    const set = sessionStorage.getItem(UPDATED_FLAG) !== null;
    sessionStorage.removeItem(UPDATED_FLAG);
    return set;
  } catch {
    return false;
  }
}
