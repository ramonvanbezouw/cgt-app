import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { FiveGEntry, emptyEmotions, newId } from './models';
import { VaultService } from './storage/vault.service';
import { SettingsService } from './settings.service';

const ENTRY_PREFIX = 'entry:';
const TAGS_KEY = 'tags';

const DEFAULT_TAGS = {
  nl: ['werk', 'thuis', 'relatie', 'familie', 'sociaal', 'gezondheid'],
  en: ['work', 'home', 'relationship', 'family', 'social', 'health'],
};

/** In-memory view of the user's 5G entries and situation tags, backed by the vault. */
@Injectable({ providedIn: 'root' })
export class EntriesStore {
  private readonly vault = inject(VaultService);
  private readonly settings = inject(SettingsService);

  private readonly _entries = signal<FiveGEntry[]>([]);
  private readonly _tags = signal<string[]>([]);
  private readonly _loaded = signal(false);

  readonly loaded = this._loaded.asReadonly();
  readonly tags = this._tags.asReadonly();
  /** Newest first. */
  readonly entries = computed(() =>
    [...this._entries()].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt)),
  );

  constructor() {
    effect(() => {
      this.vault.generation();
      if (this.vault.isOpen()) {
        void this.load();
      } else {
        this._entries.set([]);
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

  async delete(id: string): Promise<void> {
    await this.vault.remove(ENTRY_PREFIX + id);
    this._entries.update((list) => list.filter((e) => e.id !== id));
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
  snapshot(): { entries: FiveGEntry[]; tags: string[] } {
    return { entries: this._entries(), tags: this._tags() };
  }

  private async load(): Promise<void> {
    const all = await this.vault.readAll();
    const entries: FiveGEntry[] = [];
    for (const [k, v] of all) if (k.startsWith(ENTRY_PREFIX)) entries.push(v as FiveGEntry);
    this._entries.set(entries);
    const tags = all.get(TAGS_KEY) as string[] | undefined;
    if (tags) {
      this._tags.set(tags);
    } else {
      await this.setTags(DEFAULT_TAGS[this.settings.language()]);
    }
    this._loaded.set(true);
  }
}

export { ENTRY_PREFIX, TAGS_KEY };
