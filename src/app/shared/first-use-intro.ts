import { Signal, inject, signal } from '@angular/core';
import { SettingsService } from '../core/settings.service';

/**
 * Whether a tool's info sheet (ToolInfo) should open by itself, because this is the first time the
 * tool is used. Tools offer it only when starting new work: continuing or editing should pick up
 * where you left off, and the info button covers a refresher. Stored under `seenIntro`, so whoever
 * already saw the older intro screens isn't shown it again.
 */
export interface FirstUseIntro {
  readonly show: Signal<boolean>;
  /** Shows the intro, unless it was seen before. Call when new work is started. */
  offer(): void;
  /** Hides it and remembers it was seen. */
  close(): Promise<void>;
}

/** Keeps track of a tool's first-use intro. Call from a constructor or field initialiser. */
export function firstUseIntro(tool: string): FirstUseIntro {
  const settings = inject(SettingsService);
  const show = signal(false);
  return {
    show: show.asReadonly(),
    offer: () => show.set(!settings.settings().seenIntro[tool]),
    close: async () => {
      show.set(false);
      await settings.markIntroSeen(tool);
    },
  };
}
