import { DOCUMENT, Injectable, computed, effect, inject, signal } from '@angular/core';
import { DEFAULT_SETTINGS, Language, PHASES, Phase, Settings } from './models';
import { idbGet, idbPut } from './storage/idb';

@Injectable({ providedIn: 'root' })
export class SettingsService {
  private readonly doc = inject(DOCUMENT);
  private readonly _settings = signal<Settings>({ ...DEFAULT_SETTINGS });
  private readonly systemDark = signal(false);
  private loaded = false;

  readonly settings = this._settings.asReadonly();
  readonly language = computed<Language>(() => this._settings().language ?? detectLanguage());
  readonly effectiveTheme = computed(() => {
    const t = this._settings().theme;
    return t === 'auto' ? (this.systemDark() ? 'dark' : 'light') : t;
  });

  readonly phase = computed<Phase>(() => this._settings().phase ?? 'core');
  /** Challenging thoughts is part of the user's steps (default). */
  readonly challengeOn = computed(() => this.reached('challenge'));
  /** Experiments too; they build on challenging. */
  readonly experimentOn = computed(() => this.reached('experiment'));
  /** Core beliefs too (downward arrow): deeper work that usually comes last in CBT. */
  readonly coreOn = computed(() => this.reached('core'));

  constructor() {
    const mq = this.doc.defaultView?.matchMedia?.('(prefers-color-scheme: dark)');
    if (mq) {
      this.systemDark.set(mq.matches);
      mq.addEventListener('change', (e) => this.systemDark.set(e.matches));
    }
    effect(() => {
      const root = this.doc.documentElement;
      root.dataset['theme'] = this.effectiveTheme();
      root.lang = this.language();
      const meta = this.doc.querySelector('meta[name="theme-color"]');
      meta?.setAttribute('content', this.effectiveTheme() === 'dark' ? '#14181A' : '#F4F5F2');
    });
  }

  /** Each phase includes the ones before it (see PHASES). */
  private reached(p: Phase): boolean {
    return PHASES.indexOf(this.phase()) >= PHASES.indexOf(p);
  }

  async load(): Promise<void> {
    const stored = await idbGet<Partial<Settings>>('kv', 'settings');
    this._settings.set({ ...DEFAULT_SETTINGS, ...stored });
    this.loaded = true;
  }

  async update(patch: Partial<Settings>): Promise<void> {
    this._settings.update((s) => ({ ...s, ...patch }));
    if (this.loaded) await idbPut('kv', 'settings', this._settings());
  }

  markIntroSeen(tool: string): Promise<void> {
    return this.update({ seenIntro: { ...this._settings().seenIntro, [tool]: true } });
  }

  async reset(): Promise<void> {
    this._settings.set({ ...DEFAULT_SETTINGS });
    await idbPut('kv', 'settings', this._settings());
  }
}

/** First launch follows the device language; anything that isn't Dutch falls back to English. */
export function detectLanguage(): Language {
  const langs =
    typeof navigator !== 'undefined' ? (navigator.languages ?? [navigator.language]) : [];
  return langs.some((l) => l?.toLowerCase().startsWith('nl')) ? 'nl' : 'en';
}
