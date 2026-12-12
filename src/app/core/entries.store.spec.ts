import { TestBed } from '@angular/core/testing';
import { EntriesStore, TAGS_KEY } from './entries.store';
import { recordKeyOf } from './record-types';

const ENTRY_PREFIX = recordKeyOf('entries', '');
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

  it('skips a damaged record instead of failing to load everything', async () => {
    const vault = TestBed.inject(VaultService);
    const good = store.create({ event: 'heel', incomplete: false });
    await vault.replaceAll(
      new Map<string, unknown>([
        [ENTRY_PREFIX + good.id, good],
        [ENTRY_PREFIX + 'broken', { id: 'broken', thoughts: 'nope' }],
        [TAGS_KEY, ['werk']],
      ]),
    );
    for (let i = 0; i < 50 && !store.get(good.id); i++) {
      TestBed.tick();
      await new Promise((r) => setTimeout(r, 10));
    }
    expect(store.entries().map((e) => e.event)).toEqual(['heel']);
    expect(store.unreadable()).toEqual([ENTRY_PREFIX + 'broken']);
    expect(await vault.read(ENTRY_PREFIX + 'broken')).toEqual({ id: 'broken', thoughts: 'nope' });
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

  it('lets behaviour labels be renamed, on every entry that uses them', async () => {
    expect(store.behaviourTags().length).toBe(4);
    const tag = store.behaviourTags()[0];
    const e = store.create({ behaviourTags: [tag] });
    await store.save(e);
    await store.renameTag(tag, 'terugtrekken', 'behaviour');
    expect(store.behaviourTags()[0]).toBe('terugtrekken');
    expect(store.get(e.id)!.behaviourTags).toEqual(['terugtrekken']);
    expect(store.tags()).not.toContain('terugtrekken');
    await store.removeTag('terugtrekken', 'behaviour');
    expect(store.behaviourTags()).not.toContain('terugtrekken');
    expect(store.get(e.id)!.behaviourTags).toEqual(['terugtrekken']);
  });

  it('turns the old fixed behaviour keys into editable labels', async () => {
    const vault = TestBed.inject(VaultService);
    const old = store.create({ behaviourTags: ['avoiding', 'seekingSupport'] });
    await vault.replaceAll(
      new Map<string, unknown>([
        [ENTRY_PREFIX + old.id, old],
        [TAGS_KEY, ['werk']],
      ]),
    );
    for (let i = 0; i < 50 && !store.behaviourTags().length; i++) {
      TestBed.tick();
      await new Promise((r) => setTimeout(r, 10));
    }
    for (let i = 0; i < 50 && !store.get(old.id); i++) {
      TestBed.tick();
      await new Promise((r) => setTimeout(r, 10));
    }
    const names = store.behaviourTags();
    expect(names.length).toBe(4);
    expect(store.get(old.id)!.behaviourTags).toEqual([names[0], names[3]]);
  });

  it('keeps one mood score per day, and renames areas with their label', async () => {
    await store.saveMood({ date: '2026-12-07', score: 4, areas: { werk: 3 }, note: ' moe ' });
    await store.saveMood({ date: '2026-12-08', score: 6, areas: {}, note: '' });
    await store.saveMood({ date: '2026-12-07', score: 5, areas: { werk: 3 }, note: 'moe' });
    expect(store.moods().map((m) => [m.date, m.score])).toEqual([
      ['2026-12-07', 5],
      ['2026-12-08', 6],
    ]);
    expect(store.getMood('2026-12-07')!.note).toBe('moe');
    await store.renameTag('werk', 'baan');
    expect(store.getMood('2026-12-07')!.areas).toEqual({ baan: 3 });
    await store.deleteMood('2026-12-08');
    expect(store.getMood('2026-12-08')).toBeUndefined();
  });

  it('lists newest first', async () => {
    await store.save(store.create({ event: 'oud', occurredAt: '2026-01-01T10:00:00.000Z' }));
    await store.save(store.create({ event: 'nieuw', occurredAt: '2026-06-01T10:00:00.000Z' }));
    expect(store.entries().map((x) => x.event)).toEqual(['nieuw', 'oud']);
  });
});

describe('EntriesStore challenges', () => {
  let store: EntriesStore;
  let vault: VaultService;

  beforeEach(async () => {
    await idbClearAll();
    vault = TestBed.inject(VaultService);
    store = TestBed.inject(EntriesStore);
    await vault.init();
    for (let i = 0; i < 50 && !store.loaded(); i++) {
      TestBed.tick();
      await new Promise((r) => setTimeout(r, 10));
    }
  });

  async function entryWithThought() {
    const e = store.create({
      event: 'x',
      thoughts: [{ id: 't1', text: 'Ik kan dit niet', belief: 80 }],
    });
    e.emotions.afraid = 7;
    await store.save(e);
    return store.get(e.id)!;
  }

  it('copies the original ratings and locks the entry once finished', async () => {
    const e = await entryWithThought();
    const c = store.createChallenge(e, e.thoughts[0]);
    expect(c.beliefBefore).toBe(80);
    expect(c.emotionsBefore.afraid).toBe(7);
    // Re-rating starts at the original values.
    expect(c.beliefAfter).toBe(80);
    expect(c.emotionsAfter).toEqual(c.emotionsBefore);
    expect(c.emotionsAfter).not.toBe(c.emotionsBefore);

    await store.saveChallenge(c);
    expect(store.get(e.id)!.scoresLocked).toBe(false);
    await store.saveChallenge({
      ...c,
      helpfulThought: 'Ik kan meer dan ik denk',
      incomplete: false,
    });
    expect(store.get(e.id)!.scoresLocked).toBe(true);
    expect(store.challengeOf('t1')?.helpfulThought).toBe('Ik kan meer dan ik denk');
  });

  it('unlocks the entry when its last finished challenge is deleted', async () => {
    const e = await entryWithThought();
    const c = { ...store.createChallenge(e, e.thoughts[0]), incomplete: false };
    await store.saveChallenge(c);
    await store.deleteChallenge(c.id);
    expect(store.get(e.id)!.scoresLocked).toBe(false);
    expect(store.challenges()).toEqual([]);
  });

  it('shows the most recently pinned helpful thought', async () => {
    const e = await entryWithThought();
    const a = {
      ...store.createChallenge(e, e.thoughts[0]),
      helpfulThought: 'a',
      incomplete: false,
    };
    const b = {
      ...store.createChallenge(e, e.thoughts[0]),
      helpfulThought: 'b',
      incomplete: false,
    };
    await store.saveChallenge(a);
    await store.saveChallenge(b);
    expect(store.pinned()).toBeNull();
    await store.togglePin(a.id);
    await new Promise((r) => setTimeout(r, 5));
    await store.togglePin(b.id);
    expect(store.pinned()?.text).toBe('b');
    await store.togglePin(b.id);
    expect(store.pinned()?.text).toBe('a');
  });

  it('starts an experiment from a challenge at the re-rated belief', async () => {
    const e = await entryWithThought();
    const c = { ...store.createChallenge(e, e.thoughts[0]), beliefAfter: 40, incomplete: false };
    await store.saveChallenge(c);
    const x = store.createExperiment({ challenge: c });
    expect(x.beliefBefore).toBe(40);
    expect(x.beliefAfter).toBe(40);
    expect(x.entryId).toBe(e.id);
    expect(x.challengeId).toBe(c.id);
    expect(x.thought).toBe(c.thoughtText);
  });

  it('saving again replaces the record in memory and in storage; delete removes both', async () => {
    const x = { ...store.createExperiment(), thought: 't', stage: 'planned' as const };
    await store.saveExperiment(x);
    await store.saveExperiment({ ...x, stage: 'done', doneAt: new Date().toISOString() });
    expect(store.experiments().map((a) => [a.id, a.stage])).toEqual([[x.id, 'done']]);
    const stored = await vault.readAll();
    expect((stored.get('experiment:' + x.id) as { stage: string }).stage).toBe('done');
    await store.deleteExperiment(x.id);
    expect(store.experiments()).toEqual([]);
    expect((await vault.readAll()).has('experiment:' + x.id)).toBe(false);
  });

  it('only adds an experiment lesson to the helpful thoughts when chosen', async () => {
    const x = {
      ...store.createExperiment(),
      thought: 't',
      lesson: 'les',
      stage: 'done' as const,
    };
    await store.saveExperiment(x);
    expect(store.helpful()).toEqual([]);
    await store.saveExperiment({ ...x, savedAsHelpful: true });
    expect(store.helpful().map((h) => [h.kind, h.text])).toEqual([['experiment', 'les']]);
    await store.togglePinCard({ kind: 'experiment', id: x.id });
    expect(store.pinned()?.id).toBe(x.id);
  });

  it('keeps experiments when their entry is deleted, without the link', async () => {
    const e = await entryWithThought();
    const x = store.createExperiment({ entry: e, thought: e.thoughts[0] });
    await store.saveExperiment(x);
    await store.delete(e.id);
    expect(store.getExperiment(x.id)?.entryId).toBeNull();
    expect(store.getExperiment(x.id)?.thoughtId).toBeNull();
  });

  it('keeps downward arrows per thought, oldest first, and deletes them with their entry', async () => {
    const e = await entryWithThought();
    const first = store.createArrow(e, e.thoughts[0]);
    expect(first).toEqual(
      expect.objectContaining({ thought: 'Ik kan dit niet', layers: [], incomplete: true }),
    );
    await store.saveArrow({ ...first, createdAt: '2026-01-01T00:00:00.000Z' });
    const second = store.createArrow(e, e.thoughts[0]);
    await store.saveArrow(second);
    expect(store.arrowsFor(e.id).map((a) => a.id)).toEqual([first.id, second.id]);
    await store.delete(e.id);
    expect(store.arrows()).toEqual([]);
  });

  it('deletes the challenges together with their entry', async () => {
    const e = await entryWithThought();
    await store.saveChallenge(store.createChallenge(e, e.thoughts[0]));
    await store.delete(e.id);
    expect(store.challenges()).toEqual([]);
  });
  it('deleting a challenge keeps its experiments on the thought, only the challenge link goes', async () => {
    const e = await entryWithThought();
    const c = { ...store.createChallenge(e, e.thoughts[0]), incomplete: false };
    await store.saveChallenge(c);
    const x = store.createExperiment({ challenge: c });
    await store.saveExperiment(x);
    await store.deleteChallenge(c.id);
    expect(store.getExperiment(x.id)).toEqual(
      expect.objectContaining({ entryId: e.id, thoughtId: 't1', challengeId: null }),
    );
  });

  it('deleting an entry clears every link to it, also in storage', async () => {
    const vault = TestBed.inject(VaultService);
    const e = await entryWithThought();
    const c = { ...store.createChallenge(e, e.thoughts[0]), incomplete: false };
    await store.saveChallenge(c);
    const x = store.createExperiment({ challenge: c });
    await store.saveExperiment(x);
    const a = store.createArrow(e, e.thoughts[0]);
    await store.saveArrow(a);
    await store.delete(e.id);
    expect(await vault.read(recordKeyOf('challenges', c.id))).toBeUndefined();
    expect(await vault.read(recordKeyOf('arrows', a.id))).toBeUndefined();
    expect(await vault.read(recordKeyOf('experiments', x.id))).toEqual(
      expect.objectContaining({ entryId: null, thoughtId: null, challengeId: null }),
    );
  });

  it('keeps the work on a thought when its record cannot be read', async () => {
    const vault = TestBed.inject(VaultService);
    const e = await entryWithThought();
    const c = { ...store.createChallenge(e, e.thoughts[0]), incomplete: false };
    const a = store.createArrow(e, e.thoughts[0]);
    await vault.replaceAll(
      new Map<string, unknown>([
        [recordKeyOf('entries', e.id), { id: e.id, thoughts: 'damaged' }],
        [recordKeyOf('challenges', c.id), c],
        [recordKeyOf('arrows', a.id), a],
        [TAGS_KEY, ['werk']],
      ]),
    );
    for (let i = 0; i < 50 && !store.getArrow(a.id); i++) {
      TestBed.tick();
      await new Promise((r) => setTimeout(r, 10));
    }
    expect(store.get(e.id)).toBeUndefined();
    expect(store.getChallenge(c.id)?.id).toBe(c.id);
    expect(store.getArrow(a.id)?.id).toBe(a.id);
    expect(store.unreadable()).toEqual([recordKeyOf('entries', e.id)]);
  });
  it('runs one log at a time: starting another closes the running one', async () => {
    const first = await store.startLog({
      oldBelief: 'Ik ben niet goed genoeg',
      newBelief: ' Ik ben op veel punten best oké ',
      arrowIds: [],
      old: 85,
      new: 20,
    });
    expect(store.openLog()?.newBelief).toBe('Ik ben op veel punten best oké');
    const second = await store.startLog({
      oldBelief: 'Anderen laten me vallen',
      newBelief: 'Sommige mensen blijven',
      arrowIds: [],
      old: 70,
      new: 30,
    });
    expect(store.openLog()?.id).toBe(second.id);
    expect(store.getLog(first.id)?.closedAt).not.toBeNull();
  });

  it('keeps at most three things per day and replaces that day when written again', async () => {
    const l = await store.startLog({
      oldBelief: 'a',
      newBelief: 'b',
      arrowIds: [],
      old: 50,
      new: 10,
    });
    await store.setLogDay(l.id, '2026-12-11', ['een', ' ', 'twee', 'drie', 'vier']);
    expect(store.getLog(l.id)!.entries.map((e) => e.text)).toEqual(['een', 'twee', 'drie']);
    await store.setLogDay(l.id, '2026-12-11', ['alleen dit']);
    await store.setLogDay(l.id, '2026-12-12', ['morgen']);
    expect(store.getLog(l.id)!.entries.map((e) => e.text)).toEqual(['alleen dit', 'morgen']);
    await store.rateLog(l.id, 40, 35);
    expect(store.getLog(l.id)!.ratings.map((r) => r.new)).toEqual([10, 35]);
  });

  it('keeps a log when its arrow or the whole record is deleted, without the link', async () => {
    const e = await entryWithThought();
    const a = { ...store.createArrow(e, e.thoughts[0]), core: 'Ik faal', incomplete: false };
    await store.saveArrow(a);
    const b = { ...store.createArrow(e, e.thoughts[0]), core: 'Ik faal', incomplete: false };
    await store.saveArrow(b);
    const l = await store.startLog({
      oldBelief: 'Ik faal',
      newBelief: 'Soms lukt het',
      arrowIds: [a.id, b.id],
      old: 80,
      new: 20,
    });
    expect(store.logOfArrow(a.id)?.id).toBe(l.id);
    await store.saveLogDraft({
      arrowId: a.id,
      joinLogId: null,
      joinArrowId: null,
      newBelief: 'half',
      old: 80,
      new: 20,
      step: 0,
    });
    await store.deleteArrow(a.id);
    expect(store.getLog(l.id)?.arrowIds).toEqual([b.id]);
    expect(store.logDraft()).toBeNull();
    await store.delete(e.id);
    expect(store.getLog(l.id)?.arrowIds).toEqual([]);
    expect(store.getLog(l.id)?.newBelief).toBe('Soms lukt het');
  });

  it('finds a thought of a record, or nothing when either is gone', async () => {
    const e = await entryWithThought();
    expect(store.thoughtOf(e.id, 't1')?.thought.text).toBe('Ik kan dit niet');
    expect(store.thoughtOf(e.id, 'nope')).toBeNull();
    expect(store.thoughtOf('nope', 't1')).toBeNull();
    expect(store.thoughtOf(undefined, undefined)).toBeNull();
  });

  it('lists the work on one thought only, and its one downward arrow', async () => {
    const e = await entryWithThought();
    const other = { ...e, thoughts: [...e.thoughts, { id: 't2', text: 'Anders', belief: 40 }] };
    await store.save(other);
    await store.saveChallenge(store.createChallenge(other, other.thoughts[0]));
    await store.saveExperiment(
      store.createExperiment({ entry: other, thought: other.thoughts[1] }),
    );
    const a = store.createArrow(other, other.thoughts[0]);
    await store.saveArrow(a);
    const t1 = store.workOn(e.id, 't1');
    expect([t1.challenges.length, t1.experiments.length, t1.arrows.length]).toEqual([1, 0, 1]);
    const t2 = store.workOn(e.id, 't2');
    expect([t2.challenges.length, t2.experiments.length, t2.arrows.length]).toEqual([0, 1, 0]);
    expect(store.arrowOn(e.id, 't1')?.id).toBe(a.id);
    expect(store.arrowOn(e.id, 't2')).toBeUndefined();
  });

  it('names what hangs off a record: each log once, even when two arrows share it', async () => {
    const e = await entryWithThought();
    await store.saveChallenge(store.createChallenge(e, e.thoughts[0]));
    await store.saveExperiment(store.createExperiment({ entry: e, thought: e.thoughts[0] }));
    await store.saveCircle({ ...store.createCircle(e), incomplete: false });
    const a = { ...store.createArrow(e, e.thoughts[0]), core: 'Ik faal', incomplete: false };
    const b = { ...store.createArrow(e, e.thoughts[0]), core: 'Ik faal', incomplete: false };
    await store.saveArrow(a);
    await store.saveArrow(b);
    await store.startLog({
      oldBelief: 'Ik faal',
      newBelief: 'Soms',
      arrowIds: [a.id, b.id],
      old: 80,
      new: 20,
    });
    const r = store.relatedTo(e.id);
    expect(r.challenges.length).toBe(1);
    expect(r.arrows.length).toBe(2);
    expect(r.experiments.length).toBe(1);
    expect(r.circles.length).toBe(1);
    expect(r.logs.length).toBe(1);
    expect(store.relatedTo('nope')).toEqual({
      challenges: [],
      arrows: [],
      experiments: [],
      circles: [],
      logs: [],
    });
  });

  it('pins and unpins helpful thoughts from a challenge and from an experiment', async () => {
    const e = await entryWithThought();
    const c = {
      ...store.createChallenge(e, e.thoughts[0]),
      helpfulThought: 'Soms',
      incomplete: false,
    };
    await store.saveChallenge(c);
    await store.togglePinCard({ kind: 'challenge', id: c.id });
    expect(store.getChallenge(c.id)?.pinnedAt).toBeTruthy();
    await store.togglePinCard({ kind: 'challenge', id: c.id });
    expect(store.getChallenge(c.id)?.pinnedAt).toBeNull();
    const x = store.createExperiment({ challenge: c });
    await store.saveExperiment(x);
    await store.togglePinCard({ kind: 'experiment', id: x.id });
    expect(store.getExperiment(x.id)?.pinnedAt).toBeTruthy();
    await store.togglePinCard({ kind: 'experiment', id: x.id });
    expect(store.getExperiment(x.id)?.pinnedAt).toBeNull();
  });

  it('gives every new record its own id and the same created and updated time', () => {
    const e = store.create();
    const thought = { id: 't', text: 'x', belief: 50 };
    const made = [
      e,
      store.createChallenge(e, thought),
      store.createExperiment(),
      store.createArrow(e, thought),
      store.createCircle(e),
    ];
    expect(new Set(made.map((m) => m.id)).size).toBe(made.length);
    for (const m of made) expect(m.updatedAt).toBe(m.createdAt);
    expect(e.occurredAt).toBe(e.createdAt);
  });
});

describe('EntriesStore circles', () => {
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

  it('takes the topic from the record it starts from', async () => {
    const e = store.create({ event: 'Presentatie op werk' });
    await store.save(e);
    const c = store.createCircle(e);
    expect(c.topic).toBe('Presentatie op werk');
    expect(c.entryId).toBe(e.id);
    await store.saveCircle(c);
    expect(store.circlesFor(e.id).length).toBe(1);
  });

  it('drops steps for items that moved to "no influence" or were removed', async () => {
    const c = store.createCircle();
    await store.saveCircle({
      ...c,
      items: [
        { id: 'a', text: 'Slides afmaken', ring: 'control' },
        { id: 'b', text: 'Publiek', ring: 'none' },
      ],
      steps: [
        { id: 's1', itemId: 'a', text: 'Vanavond', done: false },
        { id: 's2', itemId: 'b', text: 'x', done: false },
        { id: 's3', itemId: 'gone', text: 'y', done: false },
      ],
    });
    expect(store.getCircle(c.id)!.steps.map((s) => s.id)).toEqual(['s1']);
  });

  it('keeps a circle when its record is deleted, without the link', async () => {
    const e = store.create({ event: 'x' });
    await store.save(e);
    const c = store.createCircle(e);
    await store.saveCircle(c);
    await store.delete(e.id);
    expect(store.getCircle(c.id)?.entryId).toBeNull();
    expect(store.getCircle(c.id)?.topic).toBe('x');
  });
});

describe('EntriesStore labels', () => {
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

  it('knows whether a label is in use, by records or by mood areas', async () => {
    await store.save(store.create({ situationTags: ['werk'], behaviourTags: ['vermijden'] }));
    await store.saveMood({ date: '2026-12-01', score: 5, areas: { thuis: 6 }, note: '' });
    expect(store.labelInUse('werk', 'situation')).toBe(true);
    expect(store.labelInUse('thuis', 'situation')).toBe(true);
    expect(store.labelInUse('sociaal', 'situation')).toBe(false);
    expect(store.labelInUse('vermijden', 'behaviour')).toBe(true);
    // Mood areas are situations only.
    expect(store.labelInUse('thuis', 'behaviour')).toBe(false);
  });
});
