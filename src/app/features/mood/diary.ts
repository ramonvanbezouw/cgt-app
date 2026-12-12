import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { EntriesStore } from '../../core/entries.store';
import { SettingsService } from '../../core/settings.service';
import { ConfirmDialog } from '../../shared/confirm-dialog';
import { Icon } from '../../shared/icon';
import { MoodChart } from '../../shared/mood-chart';
import { MoodEditor } from '../../shared/mood-editor';
import { localDayKey } from '../dates';
import { daysBack } from '../session/items';
import { ToolInfo } from '../../shared/tool-info';

/** Stemmingsdagboek: score a day, see the line over time, and the days you scored. */
@Component({
  selector: 'app-mood-diary',
  imports: [ToolInfo, RouterLink, TranslocoPipe, Icon, MoodChart, MoodEditor, ConfirmDialog],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './diary.html',
  styles: `
    .days {
      list-style: none;
      margin: 0;
      padding: 0;
    }
    .days li {
      border-top: 1px solid var(--line);
    }
    .days li:first-child {
      border-top: none;
    }
    .days a {
      display: flex;
      gap: 0.75rem;
      align-items: baseline;
      padding: 0.6rem 0;
      color: var(--ink);
      text-decoration: none;
    }
    .score {
      font-weight: 800;
      font-size: 1.25rem;
      min-width: 1.6rem;
      text-align: right;
    }
    .note {
      white-space: pre-wrap;
    }
    .date-row {
      display: flex;
      gap: 0.5rem;
      align-items: center;
      flex-wrap: wrap;
    }
  `,
})
export class MoodDiary {
  protected readonly store = inject(EntriesStore);
  private readonly settings = inject(SettingsService);
  private readonly router = inject(Router);
  private readonly i18n = inject(TranslocoService);
  private readonly confirm = viewChild.required(ConfirmDialog);

  /** Route param: the day being scored; today when absent. */
  readonly date = input<string>();
  protected readonly today = localDayKey(new Date());
  protected readonly day = computed(() => this.date() || this.today);
  protected readonly isToday = computed(() => this.day() === this.today);

  protected readonly ranges = [14, 30, 90];
  protected readonly range = signal(30);
  protected readonly from = computed(() => daysBack(this.range()));
  /** Areas that were ever scored; each can be switched on as an extra line. */
  protected readonly usedAreas = computed(() => [
    ...new Set(this.store.moods().flatMap((m) => Object.keys(m.areas))),
  ]);
  protected readonly shownAreas = signal<string[]>([]);
  protected readonly lines = computed(() =>
    this.shownAreas().filter((a) => this.usedAreas().includes(a)),
  );

  protected readonly recent = computed(() => [...this.store.moods()].reverse().slice(0, 30));
  protected readonly dayLabel = computed(() => this.label(this.day()));
  protected readonly savedNote = signal(false);

  protected label(date: string): string {
    return new Intl.DateTimeFormat(this.settings.language(), {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    }).format(new Date(date + 'T12:00'));
  }

  protected areaText(areas: Record<string, number>): string {
    return Object.entries(areas)
      .map(([k, v]) => `${k} ${v}`)
      .join(' · ');
  }

  protected toggleArea(a: string): void {
    this.shownAreas.update((l) => (l.includes(a) ? l.filter((x) => x !== a) : [...l, a]));
  }

  protected pickDay(value: string): void {
    if (!value || value > this.today) return;
    void this.router.navigate(value === this.today ? ['/mood'] : ['/mood', value]);
  }

  protected onSaved(): void {
    this.savedNote.set(true);
    if (!this.isToday()) void this.router.navigate(['/mood']);
  }

  protected async remove(): Promise<void> {
    const ok = await this.confirm().ask(
      this.i18n.translate('mood.confirmDelete'),
      this.i18n.translate('common.delete'),
      true,
    );
    if (!ok) return;
    await this.store.deleteMood(this.day());
    void this.router.navigate(['/mood']);
  }
}
