import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { EntriesStore } from '../../core/entries.store';
import { Circle, Ring } from '../../core/models';
import { SettingsService } from '../../core/settings.service';
import { countByRing, MiniRings } from '../../shared/circle-rings';
import { Icon } from '../../shared/icon';
import { MiniRadar } from '../../shared/mini-radar';
import { localDayKey } from '../dates';

/** One day, opened from the week strip: its mood, records, challenges, circles and experiments. */
@Component({
  selector: 'app-day',
  imports: [RouterLink, TranslocoPipe, Icon, MiniRadar, MiniRings],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './day.html',
  styles: `
    .day-title::first-letter {
      text-transform: uppercase;
    }
    .nav {
      display: flex;
      justify-content: space-between;
      margin-bottom: 0.75rem;
    }
    .items {
      list-style: none;
      margin: 0;
      padding: 0;
    }
    .items li {
      border-top: 1px solid var(--line);
    }
    .items li:first-child {
      border-top: none;
    }
    .items a {
      display: flex;
      gap: 0.75rem;
      align-items: center;
      padding: 0.6rem 0;
      color: var(--ink);
      text-decoration: none;
    }
    .mood {
      display: flex;
      align-items: baseline;
      gap: 0.25rem;
      flex-wrap: wrap;
      margin: 0.25rem 0 0.5rem;
    }
    .mood b {
      font-size: 1.8rem;
    }
    .mood .note {
      flex-basis: 100%;
      white-space: pre-wrap;
    }
  `,
})
export class DayPage {
  protected readonly store = inject(EntriesStore);
  private readonly settings = inject(SettingsService);

  /** Route param, YYYY-MM-DD. */
  readonly date = input.required<string>();
  protected readonly today = localDayKey(new Date());

  protected readonly title = computed(() =>
    new Intl.DateTimeFormat(this.settings.language(), {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    }).format(this.at(this.date())),
  );
  protected readonly prev = computed(() => this.shift(-1));
  protected readonly next = computed(() => {
    const n = this.shift(1);
    return n <= this.today ? n : null;
  });

  private readonly sameDay = (iso: string) => localDayKey(new Date(iso)) === this.date();
  protected readonly mood = computed(() => this.store.getMood(this.date()));
  /** Oldest first, so the day reads in order. */
  protected readonly entries = computed(() =>
    this.store
      .entries()
      .filter((e) => this.sameDay(e.occurredAt))
      .reverse(),
  );
  protected readonly challenges = computed(() =>
    this.store.challenges().filter((c) => !c.incomplete && this.sameDay(c.createdAt)),
  );
  protected readonly circles = computed(() =>
    this.store.circles().filter((c) => this.sameDay(c.createdAt)),
  );
  /** Planned or finished that day. */
  protected readonly experiments = computed(() =>
    this.store
      .experiments()
      .filter(
        (x) =>
          x.stage !== 'draft' &&
          (this.sameDay(x.createdAt) || (!!x.doneAt && this.sameDay(x.doneAt))),
      )
      .reverse(),
  );
  protected readonly empty = computed(
    () =>
      !this.entries().length &&
      !this.challenges().length &&
      !this.circles().length &&
      !this.experiments().length,
  );

  protected time(iso: string): string {
    return new Intl.DateTimeFormat(this.settings.language(), {
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  }

  protected areaText(areas: Record<string, number>): string {
    return Object.entries(areas)
      .map(([k, v]) => `${k} ${v}`)
      .join(' · ');
  }

  protected counts(c: Circle): Record<Ring, number> {
    return countByRing(c.items);
  }

  private at(key: string): Date {
    const [y, m, d] = key.split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  private shift(days: number): string {
    const d = this.at(this.date());
    d.setDate(d.getDate() + days);
    return localDayKey(d);
  }
}
