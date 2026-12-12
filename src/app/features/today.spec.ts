import { TestBed } from '@angular/core/testing';
import { TodayService, dateOfKey } from './today';

describe('TodayService', () => {
  afterEach(() => vi.useRealTimers());

  it('moves to the new day at midnight while the app stays open', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 12, 23, 59, 0));
    const today = TestBed.inject(TodayService);
    expect(today.key()).toBe('2026-12-12');
    vi.advanceTimersByTime(30_000);
    expect(today.key()).toBe('2026-12-12');
    vi.advanceTimersByTime(60_000);
    expect(today.key()).toBe('2026-12-13');
    // And again the next night.
    vi.advanceTimersByTime(24 * 60 * 60_000);
    expect(today.key()).toBe('2026-12-14');
  });

  it('catches up when the app comes back to the foreground on another day', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 12, 10, 0, 0));
    const today = TestBed.inject(TodayService);
    // A timer that slept in the background did not fire; only the clock moved on.
    vi.setSystemTime(new Date(2026, 11, 14, 8, 0, 0));
    document.dispatchEvent(new Event('visibilitychange'));
    expect(today.key()).toBe('2026-12-14');
  });

  it('dateOfKey gives local midnight of a day key', () => {
    const d = dateOfKey('2026-03-29');
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours()]).toEqual([2026, 2, 29, 0]);
  });
});
