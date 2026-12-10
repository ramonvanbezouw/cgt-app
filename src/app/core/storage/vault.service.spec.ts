import { TestBed } from '@angular/core/testing';
import { idbClearAll, idbEntries, idbGet, idbPut } from './idb';
import { isSealed } from './crypto';
import { UPDATED_FLAG, VaultService } from './vault.service';

describe('VaultService', () => {
  let vault: VaultService;

  beforeEach(async () => {
    await idbClearAll();
    vault = TestBed.inject(VaultService);
    await vault.init();
  });

  it('opens directly when no pincode is set', async () => {
    expect(vault.state()).toBe('open');
    await vault.write('a', { x: 1 });
    expect(await vault.read('a')).toEqual({ x: 1 });
  });

  it('encrypts every record once a pincode is set, and needs it to unlock', async () => {
    await vault.write('a', { secret: 'piekeren' });
    await vault.setPin('2468');
    for (const [, v] of await idbEntries('records')) expect(isSealed(v)).toBe(true);

    vault.lock();
    expect(vault.state()).toBe('locked');
    await expect(vault.write('b', 1)).rejects.toThrow();

    expect(await vault.unlock('0000')).toBe(false);
    expect(vault.state()).toBe('locked');
    expect(await vault.unlock('2468')).toBe(true);
    expect(await vault.read('a')).toEqual({ secret: 'piekeren' });
  }, 30_000);

  it('remembers why it locked: on start, after an update, or after time in the background', async () => {
    await vault.setPin('2468');
    await vault.init();
    expect(vault.lockReason()).toBe('start');

    sessionStorage.setItem(UPDATED_FLAG, '1');
    await vault.init();
    expect(vault.lockReason()).toBe('update');
    expect(sessionStorage.getItem(UPDATED_FLAG)).toBeNull();

    await vault.unlock('2468');
    vault.lock();
    expect(vault.lockReason()).toBe('background');
  }, 30_000);

  it('stores records unencrypted again after removing the pincode', async () => {
    await vault.write('a', 'x');
    await vault.setPin('2468');
    await vault.removePin();
    expect(vault.hasPin()).toBe(false);
    for (const [, v] of await idbEntries('records')) expect(isSealed(v)).toBe(false);
    expect(await vault.read('a')).toBe('x');
  }, 30_000);

  it('wipes everything', async () => {
    await vault.write('a', 'x');
    await vault.setPin('2468');
    await vault.wipe();
    expect(vault.hasPin()).toBe(false);
    expect(await idbEntries('records')).toEqual([]);
  }, 30_000);
  it('changes the pincode completely or not at all', async () => {
    await vault.write('a', 'x');
    await vault.setPin('2468');
    const before = await idbEntries('records');
    const lockBefore = await idbGet('kv', 'lock');
    // Make the final write fail halfway, as if the app was closed mid-change.
    const put = IDBObjectStore.prototype.put;
    const spy = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (
      this: IDBObjectStore,
      ...args: Parameters<IDBObjectStore['put']>
    ) {
      if (this.name === 'kv') throw new Error('boom');
      return put.apply(this, args);
    });
    await expect(vault.setPin('1357')).rejects.toThrow('boom');
    spy.mockRestore();

    expect(await idbEntries('records')).toEqual(before);
    expect(await idbGet('kv', 'lock')).toEqual(lockBefore);
    await vault.init();
    expect(await vault.unlock('2468')).toBe(true);
    expect(await vault.read('a')).toBe('x');
  }, 30_000);

  it('skips a record it cannot read, and keeps it through a pincode change', async () => {
    await vault.write('good', 'ok');
    await vault.setPin('2468');
    await idbPut('records', 'broken', { iv: 'AAAAAAAAAAAAAAAA', ct: 'AAAA' });

    const all = await vault.readAll();
    expect([...all]).toEqual([['good', 'ok']]);
    expect(vault.unreadable()).toEqual(['broken']);

    await vault.setPin('1357');
    expect(await vault.read('good')).toBe('ok');
    expect(await idbGet('records', 'broken')).toEqual({ iv: 'AAAAAAAAAAAAAAAA', ct: 'AAAA' });
  }, 30_000);

  it('lets an open draft save right before locking', async () => {
    await vault.setPin('2468');
    const off = vault.onBeforeLock(() => void vault.write('draft', 'last words'));
    vault.lock();
    off();
    expect(vault.state()).toBe('locked');
    await new Promise((r) => setTimeout(r, 50));
    expect(await vault.unlock('2468')).toBe(true);
    expect(await vault.read('draft')).toBe('last words');
  }, 30_000);

  it('keeps the data from before an import, so it can be undone once', async () => {
    await vault.write('old', 1);
    await vault.replaceAll(new Map([['new', 2]]));
    expect(vault.importUndoAt()).not.toBeNull();
    expect([...(await vault.readAll())]).toEqual([['new', 2]]);

    expect(await vault.undoImport()).toBe(true);
    expect([...(await vault.readAll())]).toEqual([['old', 1]]);
    expect(vault.importUndoAt()).toBeNull();
    expect(await vault.undoImport()).toBe(false);
  });
});
