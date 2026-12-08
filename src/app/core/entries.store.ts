import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { Challenge, FiveGEntry, HIGH_BELIEF, Thought, emptyEmotions, newId } from './models';
import { VaultService } from './storage/vault.service';
import { SettingsService } from './settings.service';

const ENTRY_PREFIX = 'entry:';
const TAGS_KEY = 'tags';
const CHALLENGE_PREFIX = 'challenge:';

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
  private readonly _tags = signal<string[]>([]);
  private readonly _loaded = signal(false);

  readonly loaded = this._loaded.asReadonly();
  readonly tags = this._tags.asReadonly();
  /** Newest first. */
  readonly entries = computed(() =>
    [...this._entries()].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt)),
  );

  /** Newest first. */
  readonly challenges = computed(() =>
    [...this._challenges()].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  );
  /** The most recently pinned helpful thought, shown on the overview. */
  readonly pinned = computed(
    () =>
      this._challenges()
        .filter((c) => c.pinnedAt && !c.incomplete)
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
        this._tags.set([]);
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

  /** Deletes the entry together with the challenges of its thoughts. */
  async delete(id: string): Promise<void> {
    for (const c of this.challengesFor(id)) await this.vault.remove(CHALLENGE_PREFIX + c.id);
    this._challenges.update((list) => list.filter((c) => c.entryId !== id));
    await this.vault.remove(ENTRY_PREFIX + id);
    this._entries.update((list) => list.filter((e) => e.id !== id));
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
    await this.vault.remove(CHALLENGE_PREFIX + id);
    this._challenges.update((list) => list.filter((x) => x.id !== id));
    const entry = c && this.get(c.entryId);
    if (entry?.scoresLocked && !this.challengesFor(entry.id).some((x) => !x.incomplete)) {
      const unlocked = { ...entry, scoresLocked: false, updatedAt: new Date().toISOString() };
      await this.vault.write(ENTRY_PREFIX + entry.id, unlocked);
      this._entries.update((list) => [...list.filter((e) => e.id !== entry.id), unlocked]);
    }
  }

  async setTags(tags: string[]): Promise<void> {
    const clean = [...new Set(tags.map((t) => t.trim()).filter(Boolean))];
    await this.vault.write(TAGS_KEY, clean);
    this._tags.set(clean);
  }

  async renameTag(from: string, to: string): Promise<void> {
    const name = to.trim();
    if (!name || name === from) return;
    await this.setTags(this._tags().map((t) => (t === from ? name : t)));
    for (const e of this._entries().filter((x) => x.situationTags.includes(from))) {
      await this.save({ ...e, situationTags: e.situationTags.map((t) => (t === from ? name : t)) });
    }
  }

  async removeTag(tag: string): Promise<void> {
    await this.setTags(this._tags().filter((t) => t !== tag));
  }

  /** All user data, for backups. */
  snapshot(): { entries: FiveGEntry[]; challenges: Challenge[]; tags: string[] } {
    return { entries: this._entries(), challenges: this._challenges(), tags: this._tags() };
  }

  private async load(): Promise<void> {
    const all = await this.vault.readAll();
    const entries: FiveGEntry[] = [];
    const challenges: Challenge[] = [];
    for (const [k, v] of all) {
      if (k.startsWith(ENTRY_PREFIX)) entries.push(v as FiveGEntry);
      else if (k.startsWith(CHALLENGE_PREFIX)) challenges.push(v as Challenge);
    }
    this._entries.set(entries);
    this._challenges.set(challenges);
    const tags = all.get(TAGS_KEY) as string[] | undefined;
    if (tags) {
      this._tags.set(tags);
    } else {
      await this.setTags(DEFAULT_TAGS[this.settings.language()]);
    }
    this._loaded.set(true);
  }
}

export { CHALLENGE_PREFIX, ENTRY_PREFIX, TAGS_KEY };
