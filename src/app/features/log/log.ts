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
import { PositiveLog } from '../../core/models';
import { SettingsService } from '../../core/settings.service';
import { ConfirmDialog } from '../../shared/confirm-dialog';
import { Icon } from '../../shared/icon';
import { LogChart } from '../../shared/log-chart';
import { formatDay } from '../dates';
import { logDays, ratingSpan } from './log-model';
import { ToolInfo } from '../../shared/tool-info';

/** Days shown before "Ouder tonen". */
const FIRST_DAYS = 5;

/**
 * One positive data log: the new belief next to the old one, how much both are believed over
 * time, what the user noticed, and where the old belief came up. No counts, no streaks.
 */
@Component({
  selector: 'app-log-page',
  imports: [ToolInfo, RouterLink, TranslocoPipe, Icon, LogChart, ConfirmDialog],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './log.html',
  styleUrl: './log-page.css',
})
export class LogPage {
  private readonly store = inject(EntriesStore);
  private readonly settings = inject(SettingsService);
  private readonly router = inject(Router);
  private readonly i18n = inject(TranslocoService);
  private readonly confirm = viewChild.required(ConfirmDialog);

  readonly id = input.required<string>();
  protected readonly loaded = this.store.loaded;
  protected readonly log = computed(() => this.store.getLog(this.id()));
  protected readonly showAll = signal(false);
  protected readonly days = computed(() => {
    const l = this.log();
    return l ? logDays(l) : [];
  });
  protected readonly shownDays = computed(() =>
    this.showAll() ? this.days() : this.days().slice(0, FIRST_DAYS),
  );
  /** The downward arrows that reached this belief and still exist, oldest first. */
  protected readonly arrows = computed(() => {
    const ids = this.log()?.arrowIds ?? [];
    return this.store.arrows().filter((a) => ids.includes(a.id));
  });
  protected readonly earlier = computed(() =>
    this.store.logs().filter((l) => l.closedAt && l.id !== this.id()),
  );
  /** Back to where it started: the Spoor of its first thought, while that still exists. */
  protected readonly backLink = computed(() => {
    const a = this.arrows()[0];
    return a ? ['/thoughts', a.entryId, a.thoughtId] : ['/thoughts'];
  });

  protected day(iso: string): string {
    return formatDay(iso, this.settings.language());
  }

  protected dayOf(date: string): string {
    return this.day(`${date}T12:00:00`);
  }

  protected span(l: PositiveLog) {
    const { first, last } = ratingSpan(l);
    return {
      from: this.day(l.createdAt),
      to: this.day(l.closedAt ?? l.updatedAt),
      oldFirst: first.old,
      oldLast: last.old,
      newFirst: first.new,
      newLast: last.new,
    };
  }

  protected async close(): Promise<void> {
    const t = (k: string) => this.i18n.translate(k);
    if (!(await this.confirm().ask(t('log.confirmClose'), t('log.close')))) return;
    await this.store.closeLog(this.id());
  }

  protected async remove(): Promise<void> {
    const t = (k: string) => this.i18n.translate(k);
    if (!(await this.confirm().ask(t('log.confirmDelete'), t('common.delete'), true))) return;
    const back = this.backLink();
    await this.store.deleteLog(this.id());
    await this.router.navigate(back, { replaceUrl: true });
  }
}
