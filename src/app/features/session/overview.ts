import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { EntriesStore } from '../../core/entries.store';
import { Circle, EMOTIONS, PositiveLog, RINGS, Ring } from '../../core/models';
import { SettingsService } from '../../core/settings.service';
import { CircleRings, countByRing, MiniRings } from '../../shared/circle-rings';
import { EmotionShape } from '../../shared/emotion-shape';
import { Icon } from '../../shared/icon';
import { LogChart } from '../../shared/log-chart';
import { MoodChart } from '../../shared/mood-chart';
import { PetalChart } from '../../shared/petal-chart';
import { formatDateTime, formatDay, localDayKey } from '../dates';
import { daysBack, sessionCounts, sessionItems } from './items';

/**
 * Sessie-overzicht: everything from a chosen period, one item per screen in large text,
 * to look at together with a behandelaar. Display only: nothing is exported or sent.
 */
@Component({
  selector: 'app-session-overview',
  imports: [
    RouterLink,
    TranslocoPipe,
    Icon,
    PetalChart,
    EmotionShape,
    CircleRings,
    MiniRings,
    MoodChart,
    LogChart,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './overview.html',
  styleUrl: './overview.css',
})
export class SessionOverview {
  protected readonly store = inject(EntriesStore);
  private readonly settings = inject(SettingsService);

  protected readonly presets = [7, 14, 30];
  protected readonly emotions = EMOTIONS;
  protected readonly rings = RINGS;
  protected readonly today = localDayKey(new Date());

  /** Days back from a preset, or null when a from-date is picked. */
  protected readonly preset = signal<number | null>(7);
  protected readonly fromDate = signal(localDayKey(daysBack(7)));
  /** null while choosing the period; 0 is the summary, 1.. the items. */
  protected readonly index = signal<number | null>(null);

  protected readonly from = computed(() => {
    const p = this.preset();
    if (p) return daysBack(p);
    const [y, m, d] = this.fromDate().split('-').map(Number);
    return new Date(y, m - 1, d);
  });
  protected readonly items = computed(() =>
    sessionItems(
      this.store.entries(),
      this.store.challenges(),
      this.store.circles(),
      this.from(),
      this.store.experiments(),
      this.store.logs(),
    ),
  );
  protected readonly counts = computed(() => sessionCounts(this.items()));
  protected readonly moods = this.store.moods;
  protected readonly moodDays = computed(() => {
    const from = localDayKey(this.from());
    return this.store.moods().filter((m) => m.date >= from).length;
  });
  protected readonly current = computed(() => {
    const i = this.index();
    return i ? this.items()[i - 1] : null;
  });
  protected readonly fromLabel = computed(() =>
    new Intl.DateTimeFormat(this.settings.language(), {
      weekday: 'short',
      day: 'numeric',
      month: 'long',
    }).format(this.from()),
  );

  protected pickPreset(days: number): void {
    this.preset.set(days);
    this.fromDate.set(localDayKey(daysBack(days)));
  }

  protected pickDate(value: string): void {
    if (!value) return;
    this.preset.set(null);
    this.fromDate.set(value);
  }

  protected go(i: number | null): void {
    this.index.set(i);
    setTimeout(() => document.querySelector<HTMLElement>('main h1, main h2.screen-title')?.focus());
  }

  protected day(date: string): string {
    return formatDay(`${date}T12:00:00`, this.settings.language());
  }

  /** Re-ratings of a log made in the period (the start rating counts when it started then). */
  protected ratingsIn(l: PositiveLog) {
    const start = this.from().toISOString();
    return l.ratings.filter((r) => r.at >= start);
  }

  protected when(iso: string): string {
    return formatDateTime(iso, this.settings.language());
  }

  protected counts4(c: Circle): Record<Ring, number> {
    return countByRing(c.items);
  }

  protected itemsIn(c: Circle, ring: Ring) {
    return c.items.filter((i) => i.ring === ring);
  }

  protected stepText(c: Circle, itemId: string): string {
    return c.items.find((i) => i.id === itemId)?.text ?? '';
  }
}
