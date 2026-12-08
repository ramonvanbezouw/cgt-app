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
import { BeliefBars } from '../../shared/belief-bars';
import { ConfirmDialog } from '../../shared/confirm-dialog';
import { Icon } from '../../shared/icon';
import { formatDateTime } from '../dates';

/** One experiment: the plan, and once filled in, the outcome and the belief before and after. */
@Component({
  selector: 'app-experiment-detail',
  imports: [RouterLink, TranslocoPipe, Icon, BeliefBars, ConfirmDialog],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './detail.html',
  styles: `
    .thought {
      font-size: 1.2rem;
      font-weight: 600;
      margin: 0.25rem 0 0.5rem;
    }
    .lesson {
      font-size: 1.15rem;
      font-weight: 600;
      margin: 0.25rem 0 0.75rem;
    }
    dt {
      font-weight: 600;
      margin-top: 0.6rem;
      font-size: 0.95rem;
    }
    dd {
      margin: 0;
      white-space: pre-wrap;
    }
    .actions {
      justify-content: space-between;
      margin-top: 1rem;
    }
    .next {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
      margin-top: 0.75rem;
    }
  `,
})
export class ExperimentDetail {
  private readonly store = inject(EntriesStore);
  private readonly settings = inject(SettingsService);
  private readonly router = inject(Router);
  private readonly i18n = inject(TranslocoService);
  private readonly confirm = viewChild.required(ConfirmDialog);

  readonly id = input.required<string>();
  protected readonly x = computed(() => this.store.getExperiment(this.id()));
  protected readonly entry = computed(() => {
    const x = this.x();
    return x?.entryId ? this.store.get(x.entryId) : undefined;
  });
  protected readonly challenge = computed(() => {
    const x = this.x();
    return x?.challengeId ? this.store.getChallenge(x.challengeId) : undefined;
  });
  protected readonly created = computed(() => {
    const x = this.x();
    return x ? formatDateTime(x.createdAt, this.settings.language()) : '';
  });
  protected readonly doneAt = computed(() => {
    const x = this.x();
    return x?.doneAt ? formatDateTime(x.doneAt, this.settings.language()) : '';
  });

  protected togglePin(): Promise<void> {
    return this.store.togglePinCard({ kind: 'experiment', id: this.id() });
  }

  protected async remove(): Promise<void> {
    const t = (k: string) => this.i18n.translate(k);
    if (!(await this.confirm().ask(t('experiment.confirmDelete'), t('common.delete'), true)))
      return;
    await this.store.deleteExperiment(this.id());
    await this.router.navigate(['/challenge'], {
      replaceUrl: true,
      queryParams: { view: 'experiments' },
    });
  }
}
