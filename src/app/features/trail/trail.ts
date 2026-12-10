import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { LowerCasePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { EntriesStore } from '../../core/entries.store';
import { EMOTIONS, EmotionScores } from '../../core/models';
import { SettingsService } from '../../core/settings.service';
import { Icon } from '../../shared/icon';
import { MiniPetal } from '../../shared/mini-petal';
import { formatDay } from '../dates';
import { buildTrail } from './trail-model';

/**
 * The trail (spoor) of one challenged thought, top to bottom: the 5G record it came from, the
 * challenge, then each experiment with its outcome. Cards stay neutral; only the feelings carry
 * colour. It shows what happened and draws no conclusions.
 */
@Component({
  selector: 'app-trail',
  imports: [RouterLink, TranslocoPipe, LowerCasePipe, Icon, MiniPetal],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './trail.html',
  styles: `
    .eyebrow {
      margin: 0;
      color: var(--soft);
      font-size: 0.9rem;
      font-weight: 600;
    }
    h1 {
      font-size: 1.35rem;
      margin: 0;
    }
    .steps {
      list-style: none;
      margin: 0;
      padding: 0;
    }
    .step {
      position: relative;
      margin: 0;
    }
    /* A step not taken yet: no card fill, so it recedes without lowering text contrast. */
    .step.faded {
      background: transparent;
    }
    .step.faded h2 {
      color: var(--soft);
    }
    .head {
      display: flex;
      gap: 0.75rem;
      align-items: flex-start;
    }
    .head > app-icon {
      color: var(--soft);
      margin-top: 0.1rem;
    }
    .titles {
      flex: 1;
      min-width: 0;
    }
    .titles h2 {
      margin: 0;
      font-size: 1.05rem;
    }
    .meta {
      margin: 0.1rem 0 0;
      color: var(--soft);
      font-size: 0.9rem;
    }
    .belief {
      margin: 0.6rem 0 0;
      font-weight: 700;
    }
    .detail {
      margin: 0.4rem 0 0;
      white-space: pre-wrap;
    }
    a.stretch {
      color: inherit;
      text-decoration: none;
    }
    a.stretch::after {
      content: '';
      position: absolute;
      inset: 0;
      border-radius: inherit;
    }
    a.stretch:focus-visible::after {
      outline: 2px solid var(--acc);
      outline-offset: 2px;
    }
    .toggle {
      all: unset;
      box-sizing: border-box;
      display: flex;
      gap: 0.75rem;
      align-items: flex-start;
      width: 100%;
      cursor: pointer;
    }
    .toggle:focus-visible {
      outline: 2px solid var(--acc);
      outline-offset: 4px;
      border-radius: 8px;
    }
    .toggle .chev {
      color: var(--soft);
      transition: transform 0.15s;
    }
    .toggle[aria-expanded='true'] .chev {
      transform: rotate(90deg);
    }
    dl {
      margin: 0.75rem 0 0;
      padding-top: 0.5rem;
      border-top: 1px solid var(--line);
    }
    dt {
      font-weight: 600;
      margin-top: 0.5rem;
      font-size: 0.9rem;
      color: var(--soft);
    }
    dd {
      margin: 0;
      white-space: pre-wrap;
    }
    .arrow {
      display: flex;
      justify-content: center;
      color: var(--soft);
      padding: 0.3rem 0;
      --icon-size: 20px;
    }
    .open-record {
      display: inline-block;
      margin-top: 0.75rem;
    }
  `,
})
export class TrailPage {
  private readonly store = inject(EntriesStore);
  private readonly settings = inject(SettingsService);
  private readonly i18n = inject(TranslocoService);

  readonly id = input.required<string>();
  protected readonly open = signal(false);

  protected readonly trail = computed(() => {
    const c = this.store.getChallenge(this.id());
    if (!c) return null;
    return buildTrail(c, this.store.get(c.entryId), this.store.experiments());
  });

  protected day(iso: string | null | undefined): string {
    return iso ? formatDay(iso, this.settings.language()) : '';
  }

  /** Felt feelings only, strongest first, for the opened record. */
  protected feltText(scores: EmotionScores): string {
    const felt = EMOTIONS.filter((e) => scores[e] > 0).sort((a, b) => scores[b] - scores[a]);
    if (!felt.length) return '–';
    return felt.map((e) => `${this.i18n.translate('emotions.' + e)} ${scores[e]}`).join(' · ');
  }

  protected predictionText(text: string): string {
    return this.i18n.translate('trail.prediction', { text });
  }
}
