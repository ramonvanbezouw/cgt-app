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
import { Circle, EMOTIONS, HIGH_INTENSITY } from '../../core/models';
import { countByRing, MiniRings } from '../../shared/circle-rings';
import { SettingsService } from '../../core/settings.service';
import { ConfirmDialog } from '../../shared/confirm-dialog';
import { EmotionShape } from '../../shared/emotion-shape';
import { Icon } from '../../shared/icon';
import { PetalChart } from '../../shared/petal-chart';
import { formatDateTime } from '../dates';

@Component({
  selector: 'app-detail',
  imports: [RouterLink, TranslocoPipe, Icon, PetalChart, EmotionShape, ConfirmDialog, MiniRings],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './detail.html',
  styles: `
    dl {
      margin: 0;
    }
    dt {
      font-weight: 700;
      margin-top: 0.75rem;
    }
    dd {
      margin: 0;
      white-space: pre-wrap;
    }
    .thoughts {
      list-style: none;
      padding: 0;
      margin: 0;
    }
    .thoughts li {
      padding: 0.4rem 0;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 0.25rem 0.5rem;
    }
    .small-btn {
      min-height: 36px;
      padding: 0.2rem 0.9rem;
      font-size: 0.9rem;
    }
    .feelings {
      list-style: none;
      padding: 0;
      margin: 0;
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 0.25rem 0.75rem;
    }
    .feelings li {
      display: flex;
      align-items: center;
      gap: 0.4rem;
    }
    .feelings b {
      margin-left: auto;
    }
    .circle-link {
      display: flex;
      gap: 0.75rem;
      align-items: center;
      padding: 0.4rem 0;
      color: var(--ink);
      text-decoration: none;
    }
    .circle-link .what {
      display: block;
      font-weight: 600;
    }
    .circle-make {
      flex-wrap: nowrap;
    }
    .grow {
      flex: 1;
    }
    .actions {
      justify-content: space-between;
      margin-top: 1rem;
    }
  `,
})
export class Detail {
  protected readonly store = inject(EntriesStore);
  protected readonly settings = inject(SettingsService);
  private readonly router = inject(Router);
  private readonly i18n = inject(TranslocoService);
  private readonly confirm = viewChild.required(ConfirmDialog);

  readonly id = input.required<string>();
  protected readonly entry = computed(() => this.store.get(this.id()));
  protected readonly emotions = EMOTIONS;
  protected readonly when = computed(() => {
    const e = this.entry();
    return e ? formatDateTime(e.occurredAt, this.settings.language()) : '';
  });
  /** A quiet pointer to "Need help?" when any feeling is very strong. Never a pop-up, never an assessment. */
  protected readonly strong = computed(() => {
    const e = this.entry();
    return !!e && EMOTIONS.some((x) => e.emotions[x] >= HIGH_INTENSITY);
  });

  protected counts(c: Circle) {
    return countByRing(c.items);
  }

  protected experimentsOf(thoughtId: string) {
    return this.store.experimentsFor(this.id()).filter((x) => x.thoughtId === thoughtId);
  }

  protected doneCount(c: Circle): number {
    return c.steps.filter((s) => s.done).length;
  }

  protected async remove(): Promise<void> {
    const t = (k: string) => this.i18n.translate(k);
    const count = this.store.challengesFor(this.id()).length;
    const message = count
      ? this.i18n.translate('fiveG.detail.confirmDeleteWithChallenges', { count })
      : t('fiveG.detail.confirmDelete');
    if (!(await this.confirm().ask(message, t('common.delete'), true))) return;
    await this.store.delete(this.id());
    await this.router.navigate(['/thoughts'], { replaceUrl: true });
  }
}
