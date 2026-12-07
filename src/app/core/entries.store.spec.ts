import { TestBed } from '@angular/core/testing';
import { EntriesStore } from './entries.store';
import { idbClearAll } from './storage/idb';
import { VaultService } from './storage/vault.service';

describe('EntriesStore', () => {
  let store: EntriesStore;

  beforeEach(async () => {
    await idbClearAll();
    const vault = TestBed.inject(VaultService);
    store = TestBed.inject(EntriesStore);
    await vault.init();
    for (let i = 0; i < 50 && !store.loaded(); i++) {
      TestBed.tick();
      await new Promise((r) => setTimeout(r, 10));
    }
  });

  it('starts with the default situation tags', () => {
    expect(store.tags().length).toBe(6);
  });

  it('keeps original scores once a thought has been challenged', async () => {
    const e = store.create({
      thoughts: [{ id: 't1', text: 'Ik faal', belief: 90 }],
      scoresLocked: true,
    });
    e.emotions.afraid = 8;
    await store.save(e);
    await store.save({
      ...e,
      event: 'aangepast',
      emotions: { ...e.emotions, afraid: 2 },
      thoughts: [{ id: 't1', text: 'Ik faal soms', belief: 10 }],
    });
    const saved = store.get(e.id)!;
    expect(saved.event).toBe('aangepast');
    expect(saved.emotions.afraid).toBe(8);
    expect(saved.thoughts[0]).toEqual({ id: 't1', text: 'Ik faal soms', belief: 90 });
  });

  it('renames a tag on every entry that uses it', async () => {
    const tag = store.tags()[0];
    const e = store.create({ situationTags: [tag] });
    await store.save(e);
    await store.renameTag(tag, 'baan');
    expect(store.tags()).toContain('baan');
    expect(store.get(e.id)!.situationTags).toEqual(['baan']);
  });

  it('lists newest first', async () => {
    await store.save(store.create({ event: 'oud', occurredAt: '2026-01-01T10:00:00.000Z' }));
    await store.save(store.create({ event: 'nieuw', occurredAt: '2026-06-01T10:00:00.000Z' }));
    expect(store.entries().map((x) => x.event)).toEqual(['nieuw', 'oud']);
  });
});
