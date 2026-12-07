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
import { EMOTIONS, HIGH_INTENSITY } from '../../core/models';
import { SettingsService } from '../../core/settings.service';
import { ConfirmDialog } from '../../shared/confirm-dialog';
import { EmotionShape } from '../../shared/emotion-shape';
import { Icon } from '../../shared/icon';
import { RadarChart } from '../../shared/radar-chart';
import { formatDateTime } from '../dates';

@Component({
  selector: 'app-detail',
  imports: [RouterLink, TranslocoPipe, Icon, RadarChart, EmotionShape, ConfirmDialog],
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
    .actions {
      justify-content: space-between;
      margin-top: 1rem;
    }
  `,
})
export class Detail {
  private readonly store = inject(EntriesStore);
  private readonly settings = inject(SettingsService);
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

  protected async remove(): Promise<void> {
    const t = (k: string) => this.i18n.translate(k);
    if (!(await this.confirm().ask(t('fiveG.detail.confirmDelete'), t('common.delete'), true)))
      return;
    await this.store.delete(this.id());
    await this.router.navigate(['/5g'], { replaceUrl: true });
  }
}
