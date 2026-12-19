import { DOCUMENT, Injectable, computed, effect, inject, signal } from '@angular/core';
import { DEFAULT_SETTINGS, Language, PHASES, Phase, Settings, ThemePreference } from './models';
import { idbGet, idbPut } from './storage/idb';

@Injectable({ providedIn: 'root' })
export class SettingsService {
  private readonly doc = inject(DOCUMENT);
  private readonly _settings = signal<Settings>({ ...DEFAULT_SETTINGS });
  private readonly systemDark = signal(false);
  /** Becomes true once stored settings are read; until then public/theme.js's colours stand. */
  private readonly loaded = signal(false);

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
      root.lang = this.language();
      // Until stored settings are read, keep the colours public/theme.js picked from its mirror,
      // so an explicit choice doesn't flip to the system's for a moment.
      if (!this.loaded()) return;
      root.dataset['theme'] = this.effectiveTheme();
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
    this.loaded.set(true);
    rememberTheme(this._settings().theme);
  }

  async update(patch: Partial<Settings>): Promise<void> {
    this._settings.update((s) => ({ ...s, ...patch }));
    if (!this.loaded()) return;
    if (patch.theme) rememberTheme(patch.theme);
    await idbPut('kv', 'settings', this._settings());
  }

  markIntroSeen(tool: string): Promise<void> {
    return this.update({ seenIntro: { ...this._settings().seenIntro, [tool]: true } });
  }

  async reset(): Promise<void> {
    this._settings.set({ ...DEFAULT_SETTINGS });
    rememberTheme(DEFAULT_SETTINGS.theme);
    await idbPut('kv', 'settings', this._settings());
  }
}

/** Key public/theme.js reads to colour the page before the app starts. Only the theme, nothing personal. */
export const THEME_KEY = 'cogito-theme';

function rememberTheme(theme: ThemePreference): void {
  try {
    if (theme === 'auto') localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Storage blocked: the page just follows the system colours until the app starts.
  }
}

/** First launch follows the device language; anything that isn't Dutch falls back to English. */
export function detectLanguage(): Language {
  const langs =
    typeof navigator !== 'undefined' ? (navigator.languages ?? [navigator.language]) : [];
  return langs.some((l) => l?.toLowerCase().startsWith('nl')) ? 'nl' : 'en';
}
