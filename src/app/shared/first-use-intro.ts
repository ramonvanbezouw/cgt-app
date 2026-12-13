import { Signal, inject, signal } from '@angular/core';
import { SettingsService } from '../core/settings.service';

/** The short explanation a tool shows the first time it is used (see ToolIntro). */
export interface FirstUseIntro {
  readonly show: Signal<boolean>;
  /** Shows the intro, unless it was seen before. For tools that only show it for new work. */
  offer(): void;
  /** Hides it and remembers it was seen. */
  close(): Promise<void>;
}

/**
 * Keeps track of a tool's first-use intro. With `atStart` it shows right away (when not seen
 * yet); otherwise only once `offer()` is called. Call from a constructor or field initialiser.
 */
export function firstUseIntro(tool: string, { atStart = true } = {}): FirstUseIntro {
  const settings = inject(SettingsService);
  const unseen = () => !settings.settings().seenIntro[tool];
  const show = signal(atStart && unseen());
  return {
    show: show.asReadonly(),
    offer: () => show.set(unseen()),
    close: async () => {
      show.set(false);
      await settings.markIntroSeen(tool);
    },
  };
}
