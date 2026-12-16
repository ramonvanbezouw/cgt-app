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
import { EMOTIONS, HIGH_INTENSITY } from '../../core/models';
import { SettingsService } from '../../core/settings.service';
import { BeliefBars } from '../../shared/belief-bars';
import { ConfirmDialog } from '../../shared/confirm-dialog';
import { Icon } from '../../shared/icon';
import { PetalChart } from '../../shared/petal-chart';
import { formatDateTime } from '../dates';
import { ToolInfo } from '../../shared/tool-info';

/** Summary of one challenged thought: the helpful thought, and ratings before and after. */
@Component({
  selector: 'app-challenge-detail',
  imports: [ToolInfo, RouterLink, TranslocoPipe, Icon, PetalChart, BeliefBars, ConfirmDialog],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './detail.html',
  styles: `
    .helpful {
      font-size: 1.25rem;
      font-weight: 600;
      margin: 0.25rem 0 0.75rem;
    }
    .old {
      color: var(--soft);
      text-decoration: none;
    }
    dd {
      margin: 0;
      white-space: pre-wrap;
    }
    .actions {
      justify-content: space-between;
      margin-top: 1rem;
    }
  `,
})
export class ChallengeDetail {
  private readonly store = inject(EntriesStore);
  /** False until the data is read, so "missing" doesn't flash while loading. */
  protected readonly loaded = this.store.loaded;
  protected readonly settings = inject(SettingsService);
  private readonly router = inject(Router);
  private readonly confirm = viewChild.required(ConfirmDialog);

  readonly id = input.required<string>();
  protected readonly challenge = computed(() => this.store.getChallenge(this.id()));
  /** Back leads to this thought's Spoor: the detail page is one step of it. */
  protected readonly back = computed(() =>
    this.challenge() ? ['/challenge', this.id(), 'trail'] : ['/thoughts'],
  );
  protected readonly entry = computed(() => {
    const c = this.challenge();
    return c ? this.store.get(c.entryId) : undefined;
  });
  protected readonly from = computed(() => {
    const e = this.entry();
    return e ? formatDateTime(e.occurredAt, this.settings.language()) : '';
  });
  protected readonly experiments = computed(() => this.store.experimentsForChallenge(this.id()));
  protected readonly strong = computed(() => {
    const c = this.challenge();
    return !!c && EMOTIONS.some((x) => c.emotionsAfter[x] >= HIGH_INTENSITY);
  });

  protected togglePin(): Promise<void> {
    return this.store.togglePin(this.id());
  }

  protected async remove(): Promise<void> {
    if (!(await this.confirm().askDelete(['challenge.confirmDelete']))) return;
    await this.store.deleteChallenge(this.id());
    await this.router.navigate(['/thoughts'], { replaceUrl: true });
  }
}
