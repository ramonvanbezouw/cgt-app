import { TestBed } from '@angular/core/testing';
import { idbClearAll, idbEntries } from './idb';
import { isSealed } from './crypto';
import { VaultService } from './vault.service';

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
});
