import { Injectable, computed, signal } from '@angular/core';
import { idbClearAll, idbDelete, idbEntries, idbGet, idbPut, idbReplaceAll } from './idb';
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

  async init(): Promise<void> {
    const meta = await idbGet<LockMeta>('kv', 'lock');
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
    const meta = await idbGet<LockMeta>('kv', 'lock');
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

  lock(reason: LockReason = 'background'): void {
    if (!this._hasPin()) return;
    this.lockReason.set(reason);
    this.key = null;
    this._state.set('locked');
  }

  async readAll(): Promise<Map<string, unknown>> {
    const out = new Map<string, unknown>();
    for (const [k, v] of await idbEntries<unknown>('records')) {
      out.set(k, await this.decode(v));
    }
    return out;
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

  /** Replaces every record, used by backup import. */
  async replaceAll(items: Map<string, unknown>): Promise<void> {
    this.assertOpen();
    const encoded: [string, unknown][] = [];
    for (const [k, v] of items) encoded.push([k, this.key ? await seal(this.key, v) : v]);
    await idbReplaceAll('records', encoded);
    this._generation.update((g) => g + 1);
  }

  /** Sets or changes the pincode and re-encrypts all records with the new key. */
  async setPin(secret: string): Promise<void> {
    this.assertOpen();
    const all = await this.readAll();
    const params = newKeyParams();
    const key = await deriveKey(secret, params);
    const encoded: [string, unknown][] = [];
    for (const [k, v] of all) encoded.push([k, await seal(key, v)]);
    await idbReplaceAll('records', encoded);
    await idbPut('kv', 'lock', { ...params, verifier: await makeVerifier(key) } satisfies LockMeta);
    this.key = key;
    this._hasPin.set(true);
  }

  /** Removes the pincode and stores all records unencrypted again. */
  async removePin(): Promise<void> {
    this.assertOpen();
    const all = await this.readAll();
    await idbReplaceAll('records', [...all]);
    await idbDelete('kv', 'lock');
    this.key = null;
    this._hasPin.set(false);
  }

  /** Deletes everything Cogito has stored on this device. */
  async wipe(): Promise<void> {
    await idbClearAll();
    this.key = null;
    this._hasPin.set(false);
    this.openVault();
  }

  /** Encrypts a value with the current key, if any (used for encrypted backups). */
  currentKey(): CryptoKey | null {
    return this.key;
  }

  async lockParams(): Promise<KeyParams | null> {
    const meta = await idbGet<LockMeta>('kv', 'lock');
    return meta ? { salt: meta.salt, iterations: meta.iterations } : null;
  }

  private openVault(): void {
    this._state.set('open');
    this._generation.update((g) => g + 1);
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
