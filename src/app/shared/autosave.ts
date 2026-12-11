import { DestroyRef, Signal, effect, inject } from '@angular/core';
import { VaultService } from '../core/storage/vault.service';

/** How long after the last change a draft is saved. */
export const AUTOSAVE_DELAY_MS = 400;

export interface AutosaveOptions<T> {
  /** Writes the record (usually a store's save method). */
  save: (value: T) => Promise<void>;
  /** False while nothing was written yet, so an untouched record is never saved as a draft. */
  hasContent: (value: T) => boolean;
  /**
   * Whether the draft still needs saving when the screen closes or the app locks. Defaults to
   * always; wizards use it to leave a record alone once it was finished.
   */
  isDraft?: (value: T) => boolean;
}

export interface Autosave<T> {
  /** Saves right away, dropping a save that was still waiting. For "finish" and "later". */
  saveNow(value: T): Promise<void>;
}

/**
 * Autosaves the record in `source` shortly after each change, and saves the open draft when the
 * screen closes, right before the app locks (while the key is still there) and before another
 * tab upgrades the database. A save that fails because the app locked in the meantime is
 * ignored: the draft stays in memory and is saved on the next change.
 *
 * Call from a constructor (it needs an injection context).
 */
export function autosave<T>(source: Signal<T | null>, opts: AutosaveOptions<T>): Autosave<T> {
  const isDraft = opts.isDraft ?? (() => true);
  let timer: ReturnType<typeof setTimeout> | undefined;

  const persist = async (value: T): Promise<void> => {
    try {
      await opts.save(value);
    } catch {
      // Locked in the meantime; kept in memory and saved on the next change.
    }
  };

  effect(() => {
    const value = source();
    if (value === null || !opts.hasContent(value)) return;
    clearTimeout(timer);
    timer = setTimeout(() => void persist(value), AUTOSAVE_DELAY_MS);
  });

  const flush = (): void => {
    clearTimeout(timer);
    const value = source();
    if (value !== null && opts.hasContent(value) && isDraft(value)) void persist(value);
  };
  const destroyRef = inject(DestroyRef);
  const off = inject(VaultService).onBeforeLock(flush);
  destroyRef.onDestroy(() => {
    off();
    flush();
  });

  return {
    saveNow(value: T): Promise<void> {
      clearTimeout(timer);
      return persist(value);
    },
  };
}
