import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  viewChild,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { EntriesStore } from '../../core/entries.store';
import { SettingsService } from '../../core/settings.service';
import { ConfirmDialog } from '../../shared/confirm-dialog';
import { Icon } from '../../shared/icon';
import { formatDay } from '../dates';
import { ToolInfo } from '../../shared/tool-info';

/** One downward arrow: the thought, every layer under it, and the core with its belief. */
@Component({
  selector: 'app-arrow-detail',
  imports: [ToolInfo, RouterLink, TranslocoPipe, Icon, ConfirmDialog],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './detail.html',
  styleUrl: './chain.css',
  styles: `
    .eyebrow {
      margin: 0;
      color: var(--soft);
      font-size: 0.9rem;
      font-weight: 600;
    }
    .asked {
      margin-top: 1rem;
    }
    .actions {
      justify-content: space-between;
      margin-top: 1rem;
    }
  `,
})
export class ArrowDetail {
  private readonly store = inject(EntriesStore);
  /** False until the data is read, so "missing" doesn't flash while loading. */
  protected readonly loaded = this.store.loaded;
  private readonly settings = inject(SettingsService);
  private readonly router = inject(Router);
  private readonly i18n = inject(TranslocoService);
  private readonly confirm = viewChild.required(ConfirmDialog);

  readonly id = input.required<string>();
  protected readonly a = computed(() => this.store.getArrow(this.id()));
  /** Back to the thought's Spoor while its record still exists. */
  protected readonly backLink = computed(() => {
    const a = this.a();
    return a && this.store.get(a.entryId) ? ['/thoughts', a.entryId, a.thoughtId] : ['/thoughts'];
  });
  protected readonly day = computed(() => {
    const a = this.a();
    return a ? formatDay(a.doneAt ?? a.createdAt, this.settings.language()) : '';
  });

  protected async remove(): Promise<void> {
    const t = (k: string) => this.i18n.translate(k);
    const kept = this.store.logOfArrow(this.id()) ? ' ' + t('log.arrowKept') : '';
    if (!(await this.confirm().ask(t('arrow.confirmDelete') + kept, t('common.delete'), true)))
      return;
    const back = this.backLink();
    await this.store.deleteArrow(this.id());
    await this.router.navigate(back, { replaceUrl: true });
  }
}
