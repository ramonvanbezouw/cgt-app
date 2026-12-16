import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  viewChild,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { EntriesStore } from '../../core/entries.store';
import { SettingsService } from '../../core/settings.service';
import { BeliefBars } from '../../shared/belief-bars';
import { ConfirmDialog } from '../../shared/confirm-dialog';
import { Icon } from '../../shared/icon';
import { formatDateTime } from '../dates';
import { ToolInfo } from '../../shared/tool-info';

/** One experiment: the plan, and once filled in, the outcome and the belief before and after. */
@Component({
  selector: 'app-experiment-detail',
  imports: [ToolInfo, RouterLink, TranslocoPipe, Icon, BeliefBars, ConfirmDialog],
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
  /** False until the data is read, so "missing" doesn't flash while loading. */
  protected readonly loaded = this.store.loaded;
  private readonly settings = inject(SettingsService);
  private readonly router = inject(Router);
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
  /** Back leads to the Spoor of the thought this experiment tests, when it has one. */
  protected readonly back = computed(() => {
    const x = this.x();
    if (x?.challengeId && this.challenge()) return ['/challenge', x.challengeId, 'trail'];
    if (x?.entryId && x.thoughtId) return ['/thoughts', x.entryId, x.thoughtId];
    return ['/thoughts'];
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
    if (!(await this.confirm().askDelete(['experiment.confirmDelete']))) return;
    await this.store.deleteExperiment(this.id());
    await this.router.navigate(['/thoughts'], { replaceUrl: true });
  }
}
