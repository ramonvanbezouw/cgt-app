import { Injectable, WritableSignal, computed, effect, inject, signal } from '@angular/core';
import {
  Challenge,
  Circle,
  DEFAULT_BEHAVIOURS,
  DownwardArrow,
  Experiment,
  HelpfulCard,
  LEGACY_BEHAVIOUR_KEYS,
  MoodDay,
  FiveGEntry,
  LogDraft,
  LogEntry,
  PositiveLog,
  Thought,
  emptyEmotions,
  isOnThought,
  newId,
  toggledStamp,
} from './models';
import { VaultService } from './storage/vault.service';
import { SettingsService } from './settings.service';
import {
  ItemOf,
  ListField,
  RECORD_FIELDS,
  RecordData,
  emptyRecordData,
  groupRecords,
  idOf,
  recordKey,
  recordKeyOf,
  singleKey,
} from './record-types';

const TAGS_KEY = singleKey('tags');
const BEHAVIOURS_KEY = singleKey('behaviourTags');

/** Sorts a copy of a list by an ISO timestamp, newest first. */
const newestFirst = <T>(list: readonly T[], at: (x: T) => string): T[] =>
  [...list].sort((a, b) => at(b).localeCompare(at(a)));

/** Id and timestamps for a record made now. */
function stamps(): { id: string; createdAt: string; updatedAt: string } {
  const now = new Date().toISOString();
  return { id: newId(), createdAt: now, updatedAt: now };
}

/** What hangs off one 5G record (see `EntriesStore.relatedTo`). */
export interface Related {
  /** Deleted with the record. */
  challenges: Challenge[];
  arrows: DownwardArrow[];
  /** Kept, without the link to the record. */
  experiments: Experiment[];
  circles: Circle[];
  /** Positive data logs made from the record's downward arrows; kept, without that link. */
  logs: PositiveLog[];
}

/** Work on one thought of a record (see `EntriesStore.workOn`). */
export interface ThoughtWork {
  challenges: Challenge[];
  experiments: Experiment[];
  arrows: DownwardArrow[];
}

const DEFAULT_TAGS = {
  nl: ['werk', 'thuis', 'relatie', 'familie', 'sociaal', 'gezondheid'],
  en: ['work', 'home', 'relationship', 'family', 'social', 'health'],
};

/** In-memory view of all the user's records (one signal per record type), backed by the vault. */
@Injectable({ providedIn: 'root' })
export class EntriesStore {
  private readonly vault = inject(VaultService);
  private readonly settings = inject(SettingsService);

  /** One signal per record type (see RECORD_TYPES). */
  private readonly data: { [K in keyof RecordData]: WritableSignal<RecordData[K]> } = (() => {
    const empty = emptyRecordData();
    return {
      entries: signal(empty.entries),
      challenges: signal(empty.challenges),
      circles: signal(empty.circles),
      moods: signal(empty.moods),
      experiments: signal(empty.experiments),
      arrows: signal(empty.arrows),
      logs: signal(empty.logs),
      tags: signal(empty.tags),
      behaviourTags: signal(empty.behaviourTags),
      logDraft: signal(empty.logDraft),
    };
  })();
  private readonly _entries = this.data.entries;
  private readonly _challenges = this.data.challenges;
  private readonly _circles = this.data.circles;
  private readonly _moods = this.data.moods;
  private readonly _experiments = this.data.experiments;
  private readonly _arrows = this.data.arrows;
  private readonly _logs = this.data.logs;
  private readonly _tags = this.data.tags;
  private readonly _behaviours = this.data.behaviourTags;
  private readonly _loaded = signal(false);

  private readonly _invalid = signal<string[]>([]);

  readonly loaded = this._loaded.asReadonly();
  /**
   * Records that are stored but couldn't be read (damaged or not decryptable). They are skipped
   * and left as they are, so the rest of the data stays usable.
   */
  readonly unreadable = computed(() => [...this.vault.unreadable(), ...this._invalid()]);
  readonly tags = this._tags.asReadonly();
  readonly behaviourTags = this._behaviours.asReadonly();
  /** Newest first. */
  readonly entries = computed(() => newestFirst(this._entries(), (e) => e.occurredAt));

  /** Newest first. */
  readonly challenges = computed(() => newestFirst(this._challenges(), (c) => c.createdAt));
  /** Newest first. */
  readonly circles = computed(() => newestFirst(this._circles(), (c) => c.createdAt));

  /** Newest first. */
  readonly experiments = computed(() => newestFirst(this._experiments(), (x) => x.createdAt));

  /** Pijltjestechniek chains, oldest first. */
  readonly arrows = computed(() =>
    [...this._arrows()].sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
  );

  /** Positive data logs, newest first. */
  readonly logs = computed(() => newestFirst(this._logs(), (l) => l.createdAt));

  /** The one log that runs now, if any. */
  readonly openLog = computed(() => this.logs().find((l) => !l.closedAt) ?? null);

  /** "My helpful thoughts": finished challenges, plus experiment lessons the user chose to keep. */
  readonly helpful = computed<HelpfulCard[]>(() => [
    ...this._challenges()
      .filter((c) => !c.incomplete)
      .map((c) => ({
        kind: 'challenge' as const,
        id: c.id,
        text: c.helpfulThought,
        thought: c.thoughtText,
        before: c.beliefBefore,
        after: c.beliefAfter,
        pinnedAt: c.pinnedAt,
        createdAt: c.createdAt,
      })),
    ...this._experiments()
      .filter((x) => x.stage === 'done' && x.savedAsHelpful && x.lesson.trim())
      .map((x) => ({
        kind: 'experiment' as const,
        id: x.id,
        text: x.lesson,
        thought: x.thought,
        before: x.beliefBefore,
        after: x.beliefAfter,
        pinnedAt: x.pinnedAt,
        createdAt: x.doneAt ?? x.createdAt,
      })),
  ]);

  /** Mood scores, oldest day first. */
  readonly moods = computed(() => [...this._moods()].sort((a, b) => a.date.localeCompare(b.date)));

  /** The most recently pinned helpful thought, shown on the overview. */
  readonly pinned = computed(
    () =>
      this.helpful()
        .filter((c) => c.pinnedAt)
        .sort((a, b) => b.pinnedAt!.localeCompare(a.pinnedAt!))[0] ?? null,
  );

  constructor() {
    effect(() => {
      this.vault.generation();
      if (this.vault.isOpen()) {
        void this.load();
      } else {
        this.setAll(emptyRecordData());
        this._loaded.set(false);
      }
    });
  }

  get(id: string): FiveGEntry | undefined {
    return this._entries().find((e) => e.id === id);
  }

  /** A record and one of its thoughts, or null when either is missing. */
  thoughtOf(
    entryId: string | null | undefined,
    thoughtId: string | null | undefined,
  ): { entry: FiveGEntry; thought: Thought } | null {
    const entry = entryId ? this.get(entryId) : undefined;
    const thought = entry?.thoughts.find((t) => t.id === thoughtId);
    return entry && thought ? { entry, thought } : null;
  }

  /** The challenges, experiments and downward arrows made from one thought of a record. */
  workOn(entryId: string, thoughtId: string): ThoughtWork {
    const on = (x: { entryId: string | null; thoughtId: string | null }) =>
      isOnThought(x, entryId, thoughtId);
    return {
      challenges: this.challenges().filter(on),
      experiments: this.experiments().filter(on),
      arrows: this.arrows().filter(on),
    };
  }

  /** The downward arrow of a thought; there is at most one per thought. */
  arrowOn(entryId: string, thoughtId: string): DownwardArrow | undefined {
    return this.arrows().find((a) => isOnThought(a, entryId, thoughtId));
  }

  /** Everything that hangs off a record: what goes when it is deleted, and what stays. */
  relatedTo(entryId: string): Related {
    const arrows = this.arrowsFor(entryId);
    return {
      challenges: this.challengesFor(entryId),
      arrows,
      experiments: this.experimentsFor(entryId),
      circles: this.circlesFor(entryId),
      logs: this.logsOfArrows(arrows.map((a) => a.id)),
    };
  }

  create(partial: Partial<FiveGEntry> = {}): FiveGEntry {
    const s = stamps();
    return {
      ...s,
      occurredAt: s.createdAt,
      event: '',
      situationTags: [],
      thoughts: [],
      emotions: emptyEmotions(),
      behaviour: '',
      behaviourTags: [],
      consequenceShort: '',
      consequenceLong: '',
      incomplete: true,
      scoresLocked: false,
      ...partial,
    };
  }

  async save(entry: FiveGEntry): Promise<void> {
    const existing = this.get(entry.id);
    let next = { ...entry, updatedAt: new Date().toISOString() };
    if (existing?.scoresLocked) {
      // Once a thought was challenged, the original scores stay as they were.
      next = {
        ...next,
        scoresLocked: true,
        emotions: existing.emotions,
        thoughts: next.thoughts.map((t) => {
          const orig = existing.thoughts.find((o) => o.id === t.id);
          return orig ? { ...t, belief: orig.belief } : t;
        }),
      };
    }
    await this.put('entries', next);
  }

  /**
   * Deletes the entry together with the challenges and downward arrows of its thoughts. Circles made from it are kept,
   * since they stand on their own; they just lose the link.
   */
  async delete(id: string): Promise<void> {
    const r = this.relatedTo(id);
    for (const c of r.circles) await this.saveCircle({ ...c, entryId: null });
    for (const x of r.experiments)
      await this.saveExperiment({ ...x, entryId: null, thoughtId: null, challengeId: null });
    for (const c of r.challenges) await this.drop('challenges', c.id);
    for (const a of r.arrows) await this.drop('arrows', a.id);
    await this.unlinkArrows(r.arrows.map((a) => a.id));
    await this.drop('entries', id);
  }

  getCircle(id: string): Circle | undefined {
    return this._circles().find((c) => c.id === id);
  }

  circlesFor(entryId: string): Circle[] {
    return this.circles().filter((c) => c.entryId === entryId);
  }

  createCircle(entry?: FiveGEntry): Circle {
    return {
      ...stamps(),
      topic: entry?.event ?? '',
      entryId: entry?.id ?? null,
      items: [],
      steps: [],
      incomplete: true,
    };
  }

  async saveCircle(c: Circle): Promise<void> {
    // Steps only make sense for items that still exist and sit in a ring you can act on.
    const actionable = new Set(c.items.filter((i) => i.ring !== 'none').map((i) => i.id));
    const next = {
      ...c,
      steps: c.steps.filter((s) => actionable.has(s.itemId)),
      updatedAt: new Date().toISOString(),
    };
    await this.put('circles', next);
  }

  deleteCircle(id: string): Promise<void> {
    return this.drop('circles', id);
  }

  getChallenge(id: string): Challenge | undefined {
    return this._challenges().find((c) => c.id === id);
  }

  challengesFor(entryId: string): Challenge[] {
    return this._challenges().filter((c) => c.entryId === entryId);
  }

  /** The finished challenge of a thought, if any (latest first). */
  challengeOf(thoughtId: string): Challenge | undefined {
    return this.challenges().find((c) => c.thoughtId === thoughtId && !c.incomplete);
  }

  createChallenge(entry: FiveGEntry, thought: Thought): Challenge {
    return {
      ...stamps(),
      entryId: entry.id,
      thoughtId: thought.id,
      thoughtText: thought.text,
      beliefBefore: thought.belief,
      emotionsBefore: { ...entry.emotions },
      answers: [],
      distortions: [],
      helpfulThought: '',
      // Re-rating starts from the original scores, so the user adjusts from where they were.
      beliefAfter: thought.belief,
      helpfulBelief: 50,
      emotionsAfter: { ...entry.emotions },
      pinnedAt: null,
      incomplete: true,
    };
  }

  /**
   * Saves a challenge. Once it is finished, the original entry's scores are locked, so the
   * before/after comparison keeps meaning something.
   */
  async saveChallenge(c: Challenge): Promise<void> {
    const next = { ...c, updatedAt: new Date().toISOString() };
    await this.put('challenges', next);
    const entry = this.get(next.entryId);
    if (!next.incomplete && entry && !entry.scoresLocked)
      await this.save({ ...entry, scoresLocked: true });
  }

  async togglePin(id: string): Promise<void> {
    const c = this.getChallenge(id);
    if (c) await this.saveChallenge({ ...c, pinnedAt: toggledStamp(c.pinnedAt) });
  }

  /** Deletes a challenge; when no finished challenge is left for the entry, its scores unlock again. */
  async deleteChallenge(id: string): Promise<void> {
    const c = this.getChallenge(id);
    for (const x of this.experimentsForChallenge(id))
      await this.saveExperiment({ ...x, challengeId: null });
    await this.drop('challenges', id);
    const entry = c && this.get(c.entryId);
    if (entry?.scoresLocked && !this.challengesFor(entry.id).some((x) => !x.incomplete)) {
      // Written directly: save() would keep the scores locked.
      await this.put('entries', {
        ...entry,
        scoresLocked: false,
        updatedAt: new Date().toISOString(),
      });
    }
  }

  getExperiment(id: string): Experiment | undefined {
    return this._experiments().find((x) => x.id === id);
  }

  /** Experiments linked to a 5G entry, directly or through one of its challenges. */
  experimentsFor(entryId: string): Experiment[] {
    return this.experiments().filter((x) => x.entryId === entryId);
  }

  experimentsForChallenge(challengeId: string): Experiment[] {
    return this.experiments().filter((x) => x.challengeId === challengeId);
  }

  /**
   * A new experiment: standalone, from a thought in a 5G entry, or from a finished challenge.
   * From a challenge, the belief to start from is the re-rated one, since that is where it stands now.
   */
  createExperiment(from?: {
    entry?: FiveGEntry;
    thought?: Thought;
    challenge?: Challenge;
  }): Experiment {
    const c = from?.challenge;
    const belief = c ? c.beliefAfter : (from?.thought?.belief ?? 50);
    return {
      ...stamps(),
      entryId: c?.entryId ?? from?.entry?.id ?? null,
      thoughtId: c?.thoughtId ?? from?.thought?.id ?? null,
      challengeId: c?.id ?? null,
      thought: c?.thoughtText ?? from?.thought?.text ?? '',
      beliefBefore: belief,
      prediction: '',
      notice: '',
      predictionBelief: 50,
      plan: '',
      safetyBehaviour: '',
      obstacles: '',
      alternative: '',
      outcome: '',
      result: null,
      lesson: '',
      beliefAfter: belief,
      savedAsHelpful: false,
      pinnedAt: null,
      stage: 'draft',
      doneAt: null,
    };
  }

  async saveExperiment(x: Experiment): Promise<void> {
    await this.put('experiments', { ...x, updatedAt: new Date().toISOString() });
  }

  deleteExperiment(id: string): Promise<void> {
    return this.drop('experiments', id);
  }

  /** Pins or unpins a helpful thought, from a challenge or from an experiment. */
  async togglePinCard(card: Pick<HelpfulCard, 'kind' | 'id'>): Promise<void> {
    if (card.kind === 'challenge') return this.togglePin(card.id);
    const x = this.getExperiment(card.id);
    if (x) await this.saveExperiment({ ...x, pinnedAt: toggledStamp(x.pinnedAt) });
  }

  getArrow(id: string): DownwardArrow | undefined {
    return this._arrows().find((a) => a.id === id);
  }

  arrowsFor(entryId: string): DownwardArrow[] {
    return this.arrows().filter((a) => a.entryId === entryId);
  }

  createArrow(entry: FiveGEntry, thought: Thought): DownwardArrow {
    return {
      ...stamps(),
      entryId: entry.id,
      thoughtId: thought.id,
      thought: thought.text,
      layers: [],
      core: '',
      coreBelief: 50,
      doneAt: null,
      incomplete: true,
    };
  }

  async saveArrow(a: DownwardArrow): Promise<void> {
    await this.put('arrows', { ...a, updatedAt: new Date().toISOString() });
  }

  /** Deletes a downward arrow; a positive data log made from it stays, without the link. */
  async deleteArrow(id: string): Promise<void> {
    await this.drop('arrows', id);
    await this.unlinkArrows([id]);
  }

  private async unlinkArrows(ids: string[]): Promise<void> {
    if (ids.includes(this.logDraft()?.arrowId ?? '')) await this.saveLogDraft(null);
    for (const l of this._logs().filter((x) => x.arrowIds.some((a) => ids.includes(a))))
      await this.saveLog({ ...l, arrowIds: l.arrowIds.filter((a) => !ids.includes(a)) });
  }

  /** The log being started, if any. */
  readonly logDraft = this.data.logDraft.asReadonly();

  async saveLogDraft(d: LogDraft | null): Promise<void> {
    await this.vault.write(singleKey('logDraft'), d);
    this.data.logDraft.set(d);
  }

  getLog(id: string): PositiveLog | undefined {
    return this._logs().find((l) => l.id === id);
  }

  /** The log a downward arrow belongs to, if any. */
  logOfArrow(arrowId: string): PositiveLog | undefined {
    return this.logs().find((l) => l.arrowIds.includes(arrowId));
  }

  /** The logs made from any of these downward arrows, newest first, each once. */
  logsOfArrows(arrowIds: readonly string[]): PositiveLog[] {
    const ids = new Set(arrowIds);
    return this.logs().filter((l) => l.arrowIds.some((a) => ids.has(a)));
  }

  /**
   * Starts a log. Only one runs at a time, so a running one is closed first; it stays readable.
   */
  async startLog(p: {
    oldBelief: string;
    newBelief: string;
    arrowIds: string[];
    old: number;
    new: number;
  }): Promise<PositiveLog> {
    const now = new Date().toISOString();
    const running = this.openLog();
    if (running) await this.closeLog(running.id);
    const log: PositiveLog = {
      id: newId(),
      oldBelief: p.oldBelief.trim(),
      newBelief: p.newBelief.trim(),
      arrowIds: [...new Set(p.arrowIds)],
      ratings: [{ at: now, old: p.old, new: p.new }],
      entries: [],
      createdAt: now,
      updatedAt: now,
      closedAt: null,
    };
    await this.saveLog(log);
    return log;
  }

  async saveLog(l: PositiveLog): Promise<void> {
    await this.put('logs', { ...l, updatedAt: new Date().toISOString() });
  }

  /** Adds a downward arrow to a log (the same core belief under another thought). */
  async linkArrow(logId: string, arrowId: string): Promise<void> {
    const l = this.getLog(logId);
    if (l && !l.arrowIds.includes(arrowId))
      await this.saveLog({ ...l, arrowIds: [...l.arrowIds, arrowId] });
  }

  /** Replaces what was written on one day (at most three things; empty ones are dropped). */
  async setLogDay(logId: string, date: string, texts: string[]): Promise<void> {
    const l = this.getLog(logId);
    if (!l) return;
    const kept = l.entries.filter((e) => e.date === date);
    const next: LogEntry[] = texts
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 3)
      .map((text, i) => ({ id: kept[i]?.id ?? newId(), date, text }));
    await this.saveLog({ ...l, entries: [...l.entries.filter((e) => e.date !== date), ...next] });
  }

  async rateLog(logId: string, old: number, now: number): Promise<void> {
    const l = this.getLog(logId);
    if (!l) return;
    const rating = { at: new Date().toISOString(), old, new: now };
    await this.saveLog({ ...l, ratings: [...l.ratings, rating] });
  }

  async closeLog(id: string): Promise<void> {
    const l = this.getLog(id);
    if (l && !l.closedAt) await this.saveLog({ ...l, closedAt: new Date().toISOString() });
  }

  deleteLog(id: string): Promise<void> {
    return this.drop('logs', id);
  }

  getMood(date: string): MoodDay | undefined {
    return this._moods().find((m) => m.date === date);
  }

  /** One score per day: saving a day again replaces it. */
  async saveMood(day: Omit<MoodDay, 'updatedAt'>): Promise<void> {
    const saved: MoodDay = { ...day, note: day.note.trim(), updatedAt: new Date().toISOString() };
    await this.put('moods', saved);
  }

  deleteMood(date: string): Promise<void> {
    return this.drop('moods', date);
  }

  /** The label list for situations or for behaviour. */
  labels(kind: LabelKind): string[] {
    return kind === 'situation' ? this._tags() : this._behaviours();
  }

  async setTags(tags: string[], kind: LabelKind = 'situation'): Promise<void> {
    const clean = [...new Set(tags.map((t) => t.trim()).filter(Boolean))];
    await this.vault.write(kind === 'situation' ? TAGS_KEY : BEHAVIOURS_KEY, clean);
    (kind === 'situation' ? this._tags : this._behaviours).set(clean);
  }

  /** Renames a label in the list and in every record that uses it. */
  async renameTag(from: string, to: string, kind: LabelKind = 'situation'): Promise<void> {
    const name = to.trim();
    if (!name || name === from) return;
    await this.setTags(
      this.labels(kind).map((t) => (t === from ? name : t)),
      kind,
    );
    if (kind === 'situation') {
      for (const m of this._moods().filter((x) => from in x.areas)) {
        const areas = { ...m.areas, [name]: m.areas[from] };
        delete areas[from];
        await this.saveMood({ ...m, areas });
      }
    }
    const field = kind === 'situation' ? 'situationTags' : 'behaviourTags';
    for (const e of this._entries().filter((x) => x[field].includes(from))) {
      await this.save({
        ...e,
        [field]: [...new Set(e[field].map((t) => (t === from ? name : t)))],
      });
    }
  }

  /** Whether any record (or, for situations, any mood area) uses the label. */
  labelInUse(tag: string, kind: LabelKind): boolean {
    const field = kind === 'situation' ? 'situationTags' : 'behaviourTags';
    return (
      this._entries().some((e) => e[field].includes(tag)) ||
      (kind === 'situation' && this._moods().some((m) => tag in m.areas))
    );
  }

  /** Removes a label from the list; records that already use it keep it. */
  async removeTag(tag: string, kind: LabelKind = 'situation'): Promise<void> {
    await this.setTags(
      this.labels(kind).filter((t) => t !== tag),
      kind,
    );
  }

  /** All user data, for backups. */
  snapshot(): RecordData {
    const out = {} as Record<keyof RecordData, unknown>;
    for (const field of RECORD_FIELDS) out[field] = this.data[field]();
    return out as RecordData;
  }

  /** Stores one item of a list type and puts it in its list, replacing the one with its id. */
  private async put<K extends ListField>(field: K, item: ItemOf<K>): Promise<void> {
    await this.vault.write(recordKey(field, item), item);
    const id = idOf(field, item);
    const list = this.data[field] as unknown as WritableSignal<ItemOf<K>[]>;
    list.update((items) => [...items.filter((x) => idOf(field, x) !== id), item]);
  }

  /** Deletes one item of a list type by its id (an entry id, or a mood's date). */
  private async drop(field: ListField, id: string): Promise<void> {
    await this.vault.remove(recordKeyOf(field, id));
    const list = this.data[field] as unknown as WritableSignal<ItemOf<ListField>[]>;
    list.update((items) => items.filter((x) => idOf(field, x) !== id));
  }

  private setAll(d: RecordData): void {
    for (const field of RECORD_FIELDS) (this.data[field] as WritableSignal<unknown>).set(d[field]);
  }

  private async load(): Promise<void> {
    const { data, invalid } = groupRecords(await this.vault.readAll());
    this._invalid.set(invalid);
    const entries = data.entries ?? [];
    const { tags, behaviourTags } = data;
    if (!behaviourTags && !this.unreadable().includes(BEHAVIOURS_KEY))
      await this.migrateBehaviours(entries);
    else this._behaviours.set(behaviourTags ?? []);
    this._entries.set(entries);
    this._challenges.set(data.challenges ?? []);
    this._circles.set(data.circles ?? []);
    this._moods.set(data.moods ?? []);
    this._experiments.set(data.experiments ?? []);
    this._arrows.set(data.arrows ?? []);
    this._logs.set(data.logs ?? []);
    this.data.logDraft.set(data.logDraft ?? null);
    if (tags) {
      this._tags.set(tags);
    } else if (this.unreadable().includes(TAGS_KEY)) {
      // Don't write defaults over a label list that is only unreadable.
      this._tags.set([]);
    } else {
      await this.setTags(DEFAULT_TAGS[this.settings.language()]);
    }
    this._loaded.set(true);
  }

  /**
   * Behaviour labels used to be fixed keys, translated on screen. They are now the user's own
   * words: start the list in the current language and rewrite old keys in records to match.
   */
  private async migrateBehaviours(entries: FiveGEntry[]): Promise<void> {
    const names = DEFAULT_BEHAVIOURS[this.settings.language()];
    await this.setTags(names, 'behaviour');
    for (const [i, e] of entries.entries()) {
      const tags = e.behaviourTags.map((t) => {
        const k = LEGACY_BEHAVIOUR_KEYS.indexOf(t);
        return k >= 0 ? names[k] : t;
      });
      if (tags.some((t, k) => t !== e.behaviourTags[k])) {
        entries[i] = { ...e, behaviourTags: tags };
        await this.vault.write(recordKey('entries', entries[i]), entries[i]);
      }
    }
  }
}

export type LabelKind = 'situation' | 'behaviour';

export { BEHAVIOURS_KEY, TAGS_KEY };
