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
import { CircleLinks } from '../../shared/circle-links';
import { ConfirmDialog } from '../../shared/confirm-dialog';
import { EmotionShape } from '../../shared/emotion-shape';
import { Icon } from '../../shared/icon';
import { PetalChart } from '../../shared/petal-chart';
import { formatDateTime } from '../dates';
import { deleteMessage } from './delete-message';
import { ToolInfo } from '../../shared/tool-info';

@Component({
  selector: 'app-detail',
  imports: [
    ToolInfo,
    RouterLink,
    TranslocoPipe,
    Icon,
    PetalChart,
    EmotionShape,
    ConfirmDialog,
    CircleLinks,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './detail.html',
  styles: `
    dl {
      margin: 0;
    }
    dd {
      margin: 0;
    }
    .pre {
      white-space: pre-wrap;
    }
    /* Room between the feelings legend and the "strong feelings" nudge. */
    .help-line {
      margin-top: 1rem;
    }
    .thoughts {
      list-style: none;
      padding: 0;
      margin: 0;
    }
    .thoughts li {
      padding: 0.5rem 0;
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 0.25rem;
    }
    .thoughts li + li {
      border-top: 1px solid var(--line);
    }
    .row-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
      margin-top: 0.25rem;
    }
    .small-btn {
      min-height: 36px;
      padding: 0.2rem 0.9rem;
      font-size: 0.9rem;
      --icon-size: 18px;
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
  protected readonly store = inject(EntriesStore);
  /** False until the data is read, so "missing" doesn't flash while loading. */
  protected readonly loaded = this.store.loaded;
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

  /** Oldest first, like the trail: the belief's story in the order it happened. */
  protected experimentsOf(thoughtId: string) {
    return this.store
      .experimentsFor(this.id())
      .filter((x) => x.thoughtId === thoughtId)
      .reverse();
  }

  protected async remove(): Promise<void> {
    const r = this.store.relatedTo(this.id());
    const message = deleteMessage(
      {
        challenges: r.challenges.length,
        arrows: r.arrows.length,
        experiments: r.experiments.length,
        circles: r.circles.length,
        logs: r.logs.length,
      },
      (k, p) => this.i18n.translate(k, p),
    );
    if (!(await this.confirm().ask(message, this.i18n.translate('common.delete'), true))) return;
    await this.store.delete(this.id());
    await this.router.navigate(['/thoughts'], { replaceUrl: true });
  }
}
