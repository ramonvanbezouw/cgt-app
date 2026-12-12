import { DOCUMENT, DestroyRef, Injectable, inject, signal } from '@angular/core';
import { localDayKey } from './dates';

/**
 * Today's local date (YYYY-MM-DD) as a signal. It moves on at midnight and when the app comes
 * back to the foreground on another day, so a screen left open (an installed app often stays
 * open for days) never keeps showing yesterday as today.
 */
@Injectable({ providedIn: 'root' })
export class TodayService {
  private readonly _key = signal(localDayKey(new Date()));
  readonly key = this._key.asReadonly();

  constructor() {
    const doc = inject(DOCUMENT);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const check = () => this._key.set(localDayKey(new Date()));
    const atMidnight = () => {
      const now = new Date();
      const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      // A second late, so the clock is surely past midnight.
      timer = setTimeout(
        () => {
          check();
          atMidnight();
        },
        next.getTime() - now.getTime() + 1000,
      );
    };
    // Timers sleep with the app in the background; check again on the way back.
    const onVisible = () => {
      if (doc.visibilityState !== 'visible') return;
      check();
      clearTimeout(timer);
      atMidnight();
    };
    doc.addEventListener('visibilitychange', onVisible);
    atMidnight();
    inject(DestroyRef).onDestroy(() => {
      clearTimeout(timer);
      doc.removeEventListener('visibilitychange', onVisible);
    });
  }
}

/** The Date at local midnight of a YYYY-MM-DD key. */
export function dateOfKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}
