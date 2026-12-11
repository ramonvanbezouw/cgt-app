import { Injectable, computed, effect, inject, signal } from '@angular/core';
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
  HIGH_BELIEF,
  Thought,
  emptyEmotions,
  newId,
} from './models';
import { VaultService } from './storage/vault.service';
import { SettingsService } from './settings.service';
import {
  isArrow,
  isChallenge,
  isCircle,
  isEntry,
  isExperiment,
  isMood,
  isStringList,
} from './validate';

const ENTRY_PREFIX = 'entry:';
const TAGS_KEY = 'tags';
const BEHAVIOURS_KEY = 'behaviourTags';
const CHALLENGE_PREFIX = 'challenge:';
const CIRCLE_PREFIX = 'circle:';
const MOOD_PREFIX = 'mood:';
const EXPERIMENT_PREFIX = 'experiment:';
const ARROW_PREFIX = 'arrow:';

const DEFAULT_TAGS = {
  nl: ['werk', 'thuis', 'relatie', 'familie', 'sociaal', 'gezondheid'],
  en: ['work', 'home', 'relationship', 'family', 'social', 'health'],
};

/** In-memory view of the user's 5G entries, challenged thoughts and situation tags, backed by the vault. */
@Injectable({ providedIn: 'root' })
export class EntriesStore {
  private readonly vault = inject(VaultService);
  private readonly settings = inject(SettingsService);

  private readonly _entries = signal<FiveGEntry[]>([]);
  private readonly _challenges = signal<Challenge[]>([]);
  private readonly _circles = signal<Circle[]>([]);
  private readonly _moods = signal<MoodDay[]>([]);
  private readonly _experiments = signal<Experiment[]>([]);
  private readonly _arrows = signal<DownwardArrow[]>([]);
  private readonly _tags = signal<string[]>([]);
  private readonly _behaviours = signal<string[]>([]);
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
  readonly entries = computed(() =>
    [...this._entries()].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt)),
  );

  /** Newest first. */
  readonly challenges = computed(() =>
    [...this._challenges()].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  );
  /** Newest first. */
  readonly circles = computed(() =>
    [...this._circles()].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  );

  /** Newest first. */
  readonly experiments = computed(() =>
    [...this._experiments()].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  );

  /** Pijltjestechniek chains, oldest first. */
  readonly arrows = computed(() =>
    [...this._arrows()].sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
  );

  /** Planned experiments still waiting for their outcome, oldest first. */
  readonly awaitingOutcome = computed(() =>
    this.experiments()
      .filter((x) => x.stage === 'planned')
      .reverse(),
  );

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

  /** Strongly believed thoughts (60%+) that haven't been challenged or started yet. */
  readonly toChallenge = computed(() => {
    const started = new Set(this._challenges().map((c) => c.thoughtId));
    return this.entries().flatMap((entry) =>
      entry.thoughts
        .filter((t) => t.text.trim() && t.belief >= HIGH_BELIEF && !started.has(t.id))
        .map((thought) => ({ entry, thought })),
    );
  });

  constructor() {
    effect(() => {
      this.vault.generation();
      if (this.vault.isOpen()) {
        void this.load();
      } else {
        this._entries.set([]);
        this._challenges.set([]);
        this._circles.set([]);
        this._moods.set([]);
        this._experiments.set([]);
        this._arrows.set([]);
        this._tags.set([]);
        this._behaviours.set([]);
        this._loaded.set(false);
      }
    });
  }

  get(id: string): FiveGEntry | undefined {
    return this._entries().find((e) => e.id === id);
  }

  create(partial: Partial<FiveGEntry> = {}): FiveGEntry {
    const now = new Date().toISOString();
    return {
      id: newId(),
      occurredAt: now,
      createdAt: now,
      updatedAt: now,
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
    await this.vault.write(ENTRY_PREFIX + next.id, next);
    this._entries.update((list) => [...list.filter((e) => e.id !== next.id), next]);
  }

  /**
   * Deletes the entry together with the challenges and downward arrows of its thoughts. Circles made from it are kept,
   * since they stand on their own; they just lose the link.
   */
  async delete(id: string): Promise<void> {
    for (const c of this.circlesFor(id)) await this.saveCircle({ ...c, entryId: null });
    for (const x of this.experimentsFor(id))
      await this.saveExperiment({ ...x, entryId: null, thoughtId: null, challengeId: null });
    for (const c of this.challengesFor(id)) await this.vault.remove(CHALLENGE_PREFIX + c.id);
    this._challenges.update((list) => list.filter((c) => c.entryId !== id));
    for (const a of this.arrowsFor(id)) await this.vault.remove(ARROW_PREFIX + a.id);
    this._arrows.update((list) => list.filter((a) => a.entryId !== id));
    await this.vault.remove(ENTRY_PREFIX + id);
    this._entries.update((list) => list.filter((e) => e.id !== id));
  }

  getCircle(id: string): Circle | undefined {
    return this._circles().find((c) => c.id === id);
  }

  circlesFor(entryId: string): Circle[] {
    return this.circles().filter((c) => c.entryId === entryId);
  }

  createCircle(entry?: FiveGEntry): Circle {
    const now = new Date().toISOString();
    return {
      id: newId(),
      topic: entry?.event ?? '',
      entryId: entry?.id ?? null,
      items: [],
      steps: [],
      createdAt: now,
      updatedAt: now,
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
    await this.vault.write(CIRCLE_PREFIX + next.id, next);
    this._circles.update((list) => [...list.filter((x) => x.id !== next.id), next]);
  }

  async deleteCircle(id: string): Promise<void> {
    await this.vault.remove(CIRCLE_PREFIX + id);
    this._circles.update((list) => list.filter((x) => x.id !== id));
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
    const now = new Date().toISOString();
    return {
      id: newId(),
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
      createdAt: now,
      updatedAt: now,
      incomplete: true,
    };
  }

  /**
   * Saves a challenge. Once it is finished, the original entry's scores are locked, so the
   * before/after comparison keeps meaning something.
   */
  async saveChallenge(c: Challenge): Promise<void> {
    const next = { ...c, updatedAt: new Date().toISOString() };
    await this.vault.write(CHALLENGE_PREFIX + next.id, next);
    this._challenges.update((list) => [...list.filter((x) => x.id !== next.id), next]);
    const entry = this.get(next.entryId);
    if (!next.incomplete && entry && !entry.scoresLocked)
      await this.save({ ...entry, scoresLocked: true });
  }

  async togglePin(id: string): Promise<void> {
    const c = this.getChallenge(id);
    if (c)
      await this.saveChallenge({ ...c, pinnedAt: c.pinnedAt ? null : new Date().toISOString() });
  }

  /** Deletes a challenge; when no finished challenge is left for the entry, its scores unlock again. */
  async deleteChallenge(id: string): Promise<void> {
    const c = this.getChallenge(id);
    for (const x of this.experimentsForChallenge(id))
      await this.saveExperiment({ ...x, challengeId: null });
    await this.vault.remove(CHALLENGE_PREFIX + id);
    this._challenges.update((list) => list.filter((x) => x.id !== id));
    const entry = c && this.get(c.entryId);
    if (entry?.scoresLocked && !this.challengesFor(entry.id).some((x) => !x.incomplete)) {
      const unlocked = { ...entry, scoresLocked: false, updatedAt: new Date().toISOString() };
      await this.vault.write(ENTRY_PREFIX + entry.id, unlocked);
      this._entries.update((list) => [...list.filter((e) => e.id !== entry.id), unlocked]);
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
    const now = new Date().toISOString();
    const c = from?.challenge;
    const belief = c ? c.beliefAfter : (from?.thought?.belief ?? 50);
    return {
      id: newId(),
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
      createdAt: now,
      updatedAt: now,
      doneAt: null,
    };
  }

  async saveExperiment(x: Experiment): Promise<void> {
    const next = { ...x, updatedAt: new Date().toISOString() };
    await this.vault.write(EXPERIMENT_PREFIX + next.id, next);
    this._experiments.update((list) => [...list.filter((e) => e.id !== next.id), next]);
  }

  async deleteExperiment(id: string): Promise<void> {
    await this.vault.remove(EXPERIMENT_PREFIX + id);
    this._experiments.update((list) => list.filter((x) => x.id !== id));
  }

  /** Pins or unpins a helpful thought, from a challenge or from an experiment. */
  async togglePinCard(card: Pick<HelpfulCard, 'kind' | 'id'>): Promise<void> {
    if (card.kind === 'challenge') return this.togglePin(card.id);
    const x = this.getExperiment(card.id);
    if (x)
      await this.saveExperiment({ ...x, pinnedAt: x.pinnedAt ? null : new Date().toISOString() });
  }

  getArrow(id: string): DownwardArrow | undefined {
    return this._arrows().find((a) => a.id === id);
  }

  arrowsFor(entryId: string): DownwardArrow[] {
    return this.arrows().filter((a) => a.entryId === entryId);
  }

  createArrow(entry: FiveGEntry, thought: Thought): DownwardArrow {
    const now = new Date().toISOString();
    return {
      id: newId(),
      entryId: entry.id,
      thoughtId: thought.id,
      thought: thought.text,
      layers: [],
      core: '',
      coreBelief: 50,
      createdAt: now,
      updatedAt: now,
      doneAt: null,
      incomplete: true,
    };
  }

  async saveArrow(a: DownwardArrow): Promise<void> {
    const next = { ...a, updatedAt: new Date().toISOString() };
    await this.vault.write(ARROW_PREFIX + next.id, next);
    this._arrows.update((list) => [...list.filter((x) => x.id !== next.id), next]);
  }

  async deleteArrow(id: string): Promise<void> {
    await this.vault.remove(ARROW_PREFIX + id);
    this._arrows.update((list) => list.filter((x) => x.id !== id));
  }

  getMood(date: string): MoodDay | undefined {
    return this._moods().find((m) => m.date === date);
  }

  /** One score per day: saving a day again replaces it. */
  async saveMood(day: Omit<MoodDay, 'updatedAt'>): Promise<void> {
    const saved: MoodDay = { ...day, note: day.note.trim(), updatedAt: new Date().toISOString() };
    await this.vault.write(MOOD_PREFIX + day.date, saved);
    this._moods.update((list) => [...list.filter((m) => m.date !== day.date), saved]);
  }

  async deleteMood(date: string): Promise<void> {
    await this.vault.remove(MOOD_PREFIX + date);
    this._moods.update((list) => list.filter((m) => m.date !== date));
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

  /** Removes a label from the list; records that already use it keep it. */
  async removeTag(tag: string, kind: LabelKind = 'situation'): Promise<void> {
    await this.setTags(
      this.labels(kind).filter((t) => t !== tag),
      kind,
    );
  }

  /** All user data, for backups. */
  snapshot(): {
    entries: FiveGEntry[];
    challenges: Challenge[];
    circles: Circle[];
    moods: MoodDay[];
    experiments: Experiment[];
    arrows: DownwardArrow[];
    tags: string[];
    behaviourTags: string[];
  } {
    return {
      entries: this._entries(),
      challenges: this._challenges(),
      circles: this._circles(),
      moods: this._moods(),
      experiments: this._experiments(),
      arrows: this._arrows(),
      tags: this._tags(),
      behaviourTags: this._behaviours(),
    };
  }

  private async load(): Promise<void> {
    const all = await this.vault.readAll();
    const entries: FiveGEntry[] = [];
    const challenges: Challenge[] = [];
    const circles: Circle[] = [];
    const moods: MoodDay[] = [];
    const experiments: Experiment[] = [];
    const arrows: DownwardArrow[] = [];
    const invalid: string[] = [];
    const take = <T>(list: T[], k: string, v: unknown, ok: (v: unknown) => v is T) =>
      ok(v) ? list.push(v) : invalid.push(k);
    for (const [k, v] of all) {
      if (k.startsWith(ENTRY_PREFIX)) take(entries, k, v, isEntry);
      else if (k.startsWith(CHALLENGE_PREFIX)) take(challenges, k, v, isChallenge);
      else if (k.startsWith(CIRCLE_PREFIX)) take(circles, k, v, isCircle);
      else if (k.startsWith(MOOD_PREFIX)) take(moods, k, v, isMood);
      else if (k.startsWith(EXPERIMENT_PREFIX)) take(experiments, k, v, isExperiment);
      else if (k.startsWith(ARROW_PREFIX)) take(arrows, k, v, isArrow);
    }
    for (const k of [TAGS_KEY, BEHAVIOURS_KEY]) {
      if (all.has(k) && !isStringList(all.get(k))) {
        invalid.push(k);
        all.delete(k);
      }
    }
    this._invalid.set(invalid);
    const behaviours = all.get(BEHAVIOURS_KEY) as string[] | undefined;
    if (!behaviours && !this.unreadable().includes(BEHAVIOURS_KEY))
      await this.migrateBehaviours(entries);
    else this._behaviours.set(behaviours ?? []);
    this._entries.set(entries);
    this._challenges.set(challenges);
    this._circles.set(circles);
    this._moods.set(moods);
    this._experiments.set(experiments);
    this._arrows.set(arrows);
    const tags = all.get(TAGS_KEY) as string[] | undefined;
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
        await this.vault.write(ENTRY_PREFIX + e.id, entries[i]);
      }
    }
  }
}

export type LabelKind = 'situation' | 'behaviour';

export {
  ARROW_PREFIX,
  BEHAVIOURS_KEY,
  CHALLENGE_PREFIX,
  CIRCLE_PREFIX,
  ENTRY_PREFIX,
  EXPERIMENT_PREFIX,
  MOOD_PREFIX,
  TAGS_KEY,
};
