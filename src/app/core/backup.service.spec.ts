import { TestBed } from '@angular/core/testing';
import { BackupError, BackupService, backupFileName } from './backup.service';
import { EntriesStore } from './entries.store';
import { RECORD_FIELDS } from './record-types';
import { SettingsService } from './settings.service';
import { isSealed } from './storage/crypto';
import { idbClearAll, idbEntries, idbGet, idbPut } from './storage/idb';
import { VaultService } from './storage/vault.service';

/** Lets the store pick up a change in the vault (its effects run on a tick). */
async function until(done: () => boolean): Promise<void> {
  for (let i = 0; i < 50 && !done(); i++) {
    TestBed.tick();
    await new Promise((r) => setTimeout(r, 10));
  }
}

async function settle(store: EntriesStore): Promise<void> {
  for (let i = 0; i < 50 && !store.loaded(); i++) {
    TestBed.tick();
    await new Promise((r) => setTimeout(r, 10));
  }
}

describe('BackupService', () => {
  let vault: VaultService;
  let store: EntriesStore;
  let backup: BackupService;

  beforeEach(async () => {
    await idbClearAll();
    vault = TestBed.inject(VaultService);
    store = TestBed.inject(EntriesStore);
    backup = TestBed.inject(BackupService);
    await vault.init();
    await settle(store);
  });

  it('round-trips a plain backup', async () => {
    await store.save(store.create({ event: 'Overleg verzet', incomplete: false }));
    const file = await backup.buildFile();
    expect(file.encrypted).toBe(false);

    const parsed = backup.parse(JSON.stringify(file));
    await store.delete(store.entries()[0].id);
    await backup.restore(await backup.decrypt(parsed));
    TestBed.tick();
    await new Promise((r) => setTimeout(r, 50));
    expect(store.entries().map((e) => e.event)).toEqual(['Overleg verzet']);
  });

  it('encrypts the backup with the pincode and refuses a wrong one', async () => {
    await store.save(store.create({ event: 'Geheim' }));
    await vault.setPin('1357');
    const file = await backup.buildFile();
    expect(file.encrypted).toBe(true);
    expect(JSON.stringify(file)).not.toContain('Geheim');

    await expect(backup.decrypt(file)).rejects.toEqual(new BackupError('needsSecret'));
    await expect(backup.decrypt(file, '0000')).rejects.toEqual(new BackupError('wrongSecret'));
    const data = await backup.decrypt(file, '1357');
    expect(data.entries[0].event).toBe('Geheim');
  }, 30_000);

  it('includes challenges, and still restores older backups without them', async () => {
    const e = store.create({ event: 'x', thoughts: [{ id: 't1', text: 'gedachte', belief: 70 }] });
    await store.save(e);
    await store.saveChallenge({
      ...store.createChallenge(e, e.thoughts[0]),
      helpfulThought: 'helpend',
    });
    const data = await backup.decrypt(await backup.buildFile());
    expect(data.challenges?.[0].helpfulThought).toBe('helpend');
    await store.saveCircle({
      ...store.createCircle(e),
      items: [{ id: 'i', text: 'iets', ring: 'control' }],
    });
    const withCircle = await backup.decrypt(await backup.buildFile());
    expect(withCircle.circles?.[0].items[0].text).toBe('iets');

    await backup.restore({ entries: data.entries, tags: data.tags });
    TestBed.tick();
    await new Promise((r) => setTimeout(r, 50));
    expect(store.entries().length).toBe(1);
    expect(store.challenges()).toEqual([]);
  });

  it('includes the behaviour labels', async () => {
    await store.setTags(['vluchten', 'praten'], 'behaviour');
    const data = await backup.decrypt(await backup.buildFile());
    expect(data.behaviourTags).toEqual(['vluchten', 'praten']);
    await store.setTags(['iets anders'], 'behaviour');
    await backup.restore(data);
    for (let i = 0; i < 20 && store.behaviourTags()[0] !== 'vluchten'; i++) {
      TestBed.tick();
      await new Promise((r) => setTimeout(r, 10));
    }
    expect(store.behaviourTags()).toEqual(['vluchten', 'praten']);
  });

  it('includes mood scores', async () => {
    await store.saveMood({ date: '2026-12-08', score: 7, areas: { thuis: 8 }, note: 'fijn' });
    const data = await backup.decrypt(await backup.buildFile());
    expect(data.moods?.[0]).toEqual(expect.objectContaining({ date: '2026-12-08', score: 7 }));
    await store.deleteMood('2026-12-08');
    await backup.restore(data);
    for (let i = 0; i < 20 && !store.getMood('2026-12-08'); i++) {
      TestBed.tick();
      await new Promise((r) => setTimeout(r, 10));
    }
    expect(store.getMood('2026-12-08')?.areas).toEqual({ thuis: 8 });
  });

  it('rejects files that are not a Cogito backup', () => {
    expect(() => backup.parse('nope')).toThrow(BackupError);
    expect(() => backup.parse('')).toThrow(BackupError);
    expect(() => backup.parse('null')).toThrow(BackupError);
    expect(() => backup.parse('[]')).toThrow(BackupError);
    expect(() => backup.parse('{"app":"other"}')).toThrow(BackupError);
    // A format this version doesn't know, as a much newer app might make.
    expect(() => backup.parse('{"app":"cogito","format":2}')).toThrow(BackupError);
  });

  it('holds every kind of record, so a new kind cannot be left out of backups', async () => {
    const data = await backup.decrypt(await backup.buildFile());
    expect(Object.keys(data).sort()).toEqual([...RECORD_FIELDS].sort());
  });

  it('notes when the last backup was made', async () => {
    const settings = TestBed.inject(SettingsService);
    await settings.reset();
    await settings.load();
    const created = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:x');
    const revoked = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);
    try {
      await backup.download();
      const at = settings.settings().lastBackupAt;
      expect(at).toEqual(expect.any(String));
      expect(click).toHaveBeenCalledTimes(1);
      // Stored, so it is still known after a reload.
      expect(await idbGet<{ lastBackupAt: string }>('kv', 'settings')).toEqual(
        expect.objectContaining({ lastBackupAt: at }),
      );
    } finally {
      created.mockRestore();
      revoked.mockRestore();
      click.mockRestore();
    }
  });

  it('leaves out what it cannot read, and keeps that stored as it is', async () => {
    await store.save(store.create({ event: 'Leesbaar', incomplete: false }));
    await idbPut('records', 'entry:broken', { id: 'broken' });
    await vault.init();
    await until(() => store.unreadable().length > 0);
    expect(store.unreadable()).toEqual(['entry:broken']);

    const file = await backup.buildFile();
    expect(JSON.stringify(file)).not.toContain('broken');
    const data = await backup.decrypt(file);
    expect(data.entries.map((e) => e.event)).toEqual(['Leesbaar']);
    expect(await idbGet('records', 'entry:broken')).toEqual({ id: 'broken' });
  });

  it('stores a plain backup encrypted when restored on a device with a pincode', async () => {
    await vault.setPin('2468');
    await backup.restore({
      entries: [{ ...store.create({ event: 'Uit de backup' }), incomplete: false }],
      tags: ['werk'],
    });
    const records = await idbEntries<unknown>('records');
    expect(records.length).toBeGreaterThan(0);
    expect(records.every(([, v]) => isSealed(v))).toBe(true);
    expect(JSON.stringify(records)).not.toContain('Uit de backup');
    await until(() => store.entries().length > 0);
    expect(store.entries().map((e) => e.event)).toEqual(['Uit de backup']);
  }, 30_000);

  it('restores an encrypted backup with the pincode it was made with, also after a new one', async () => {
    await store.save(store.create({ event: 'Oude pincode', incomplete: false }));
    await vault.setPin('1111');
    const file = await backup.buildFile();
    await vault.setPin('2222');

    await expect(backup.decrypt(file, '2222')).rejects.toEqual(new BackupError('wrongSecret'));
    await backup.restore(await backup.decrypt(file, '1111'));
    // Stored with the pincode of this device now, not the one of the backup.
    vault.lock('start');
    expect(await vault.unlock('1111')).toBe(false);
    expect(await vault.unlock('2222')).toBe(true);
    await until(() => store.entries().length > 0);
    expect(store.entries().map((e) => e.event)).toEqual(['Oude pincode']);
  }, 60_000);

  it('refuses an encrypted backup that was changed after it was made', async () => {
    await store.save(store.create({ event: 'Geheim' }));
    await vault.setPin('1357');
    const file = await backup.buildFile();
    if (!file.encrypted) throw new Error('expected an encrypted backup');
    const ct = file.sealed.ct;
    const flipped = (ct[0] === 'A' ? 'B' : 'A') + ct.slice(1);
    const tampered = { ...file, sealed: { ...file.sealed, ct: flipped } };
    await expect(backup.decrypt(tampered, '1357')).rejects.toEqual(new BackupError('wrongSecret'));
  }, 30_000);

  it('includes experiments', async () => {
    const x = {
      ...store.createExperiment(),
      thought: 'Ze vinden me dom',
      stage: 'planned' as const,
    };
    await store.saveExperiment(x);
    const data = await backup.decrypt(await backup.buildFile());
    expect(data.experiments?.[0]).toEqual(expect.objectContaining({ id: x.id }));
    await store.deleteExperiment(x.id);
    await backup.restore(data);
    for (let i = 0; i < 20 && !store.getExperiment(x.id); i++) {
      TestBed.tick();
      await new Promise((r) => setTimeout(r, 10));
    }
    expect(store.getExperiment(x.id)?.thought).toBe('Ze vinden me dom');
  });

  it('includes downward arrows', async () => {
    const e = store.create({ thoughts: [{ id: 't1', text: 'Ik faal', belief: 70 }] });
    await store.save(e);
    const a = {
      ...store.createArrow(e, e.thoughts[0]),
      layers: ['Dan'],
      core: 'Ik ben niet goed genoeg',
    };
    await store.saveArrow(a);
    const data = await backup.decrypt(await backup.buildFile());
    expect(data.arrows?.[0]).toEqual(expect.objectContaining({ id: a.id }));
    await store.deleteArrow(a.id);
    await backup.restore(data);
    for (let i = 0; i < 20 && !store.getArrow(a.id); i++) {
      TestBed.tick();
      await new Promise((r) => setTimeout(r, 10));
    }
    expect(store.getArrow(a.id)?.core).toBe('Ik ben niet goed genoeg');
  });

  it('refuses a backup with a broken item before touching current data', async () => {
    await store.save(store.create({ event: 'Blijft', incomplete: false }));
    const data = await backup.decrypt(await backup.buildFile());
    const broken = { ...data, entries: [...data.entries, { id: 'x' }] } as typeof data;
    await expect(backup.restore(broken)).rejects.toEqual(new BackupError('invalid'));
    expect(store.entries().map((e) => e.event)).toEqual(['Blijft']);
    expect(vault.importUndoAt()).toBeNull();
  });

  it('can undo a restore', async () => {
    await store.save(store.create({ event: 'Van voor', incomplete: false }));
    await backup.restore({ entries: [], tags: ['werk'] });
    for (let i = 0; i < 20 && store.entries().length; i++) {
      TestBed.tick();
      await new Promise((r) => setTimeout(r, 10));
    }
    expect(store.entries()).toEqual([]);
    await vault.undoImport();
    for (let i = 0; i < 20 && !store.entries().length; i++) {
      TestBed.tick();
      await new Promise((r) => setTimeout(r, 10));
    }
    expect(store.entries().map((e) => e.event)).toEqual(['Van voor']);
  });
});

describe('backupFileName', () => {
  it('uses the local date, also late in the evening', () => {
    expect(backupFileName(new Date(2026, 11, 11, 23, 30))).toBe('cogito-backup-2026-12-11.json');
    expect(backupFileName(new Date(2026, 0, 1, 0, 15))).toBe('cogito-backup-2026-01-01.json');
  });
});
