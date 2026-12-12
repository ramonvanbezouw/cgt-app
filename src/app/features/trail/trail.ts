import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { LowerCasePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { EntriesStore } from '../../core/entries.store';
import { EMOTIONS, EmotionScores } from '../../core/models';
import { SettingsService } from '../../core/settings.service';
import { BeliefLine } from '../../shared/belief-line';
import { CircleLinks } from '../../shared/circle-links';
import { Icon } from '../../shared/icon';
import { MiniPetal } from '../../shared/mini-petal';
import { formatDay } from '../dates';
import { beliefRatings, buildTrail, Trail, trailForThought } from './trail-model';
import { ToolInfo } from '../../shared/tool-info';
import { TrailsService } from './trails.service';

/**
 * The trail (spoor) of one thought, top to bottom: the 5G record it came from, the challenge,
 * then each experiment with its outcome. The next step starts from here. Cards stay neutral; only the feelings carry
 * colour. It shows what happened and draws no conclusions.
 */
@Component({
  selector: 'app-trail',
  imports: [
    ToolInfo,
    RouterLink,
    TranslocoPipe,
    LowerCasePipe,
    Icon,
    MiniPetal,
    CircleLinks,
    BeliefLine,
  ],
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
    app-belief-line {
      margin-top: 0.35rem;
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
    .circles {
      margin-top: 0.75rem;
      border-top: 1px solid var(--line);
    }
    .open-record {
      display: block;
      width: fit-content;
      margin: 0.75rem 0 0 auto;
    }
    .next {
      position: relative;
      z-index: 1;
      margin-top: 0.75rem;
    }
    .actions {
      margin-top: 1.25rem;
    }
    .actions .btn + .btn {
      margin-top: 0.6rem;
    }
    .detail-label {
      display: block;
      color: var(--soft);
      font-size: 0.85rem;
    }
  `,
})
export class TrailPage {
  private readonly store = inject(EntriesStore);
  /** False until the data is read, so "missing" doesn't flash while loading. */
  protected readonly loaded = this.store.loaded;
  protected readonly settings = inject(SettingsService);
  private readonly i18n = inject(TranslocoService);
  private readonly trails = inject(TrailsService);

  /** Either a challenge id, or the record and thought the trail starts from. */
  readonly id = input<string>();
  readonly entryId = input<string>();
  readonly thoughtId = input<string>();
  protected readonly open = signal(false);

  protected readonly ratings = computed(() => {
    const t = this.trail();
    return t ? beliefRatings(t) : [];
  });

  protected readonly trail = computed(() => {
    const data = this.trails.data();
    const id = this.id();
    if (!id) return trailForThought(data, this.entryId() ?? '', this.thoughtId() ?? '');
    const c = this.store.getChallenge(id);
    if (!c) return null;
    return (
      trailForThought(data, c.entryId, c.thoughtId) ??
      buildTrail({ challenge: c, experiments: this.store.experimentsForChallenge(c.id) })
    );
  });

  /** Positive data logs made from this thought's downward arrows (no %, see the log page). */
  protected readonly logs = computed(() => {
    const ids = new Set(this.trail()?.arrows.map((a) => a.id) ?? []);
    return this.store.logs().filter((l) => l.arrowIds.some((a) => ids.has(a)));
  });
  protected logOf(arrowId: string) {
    return this.store.logOfArrow(arrowId);
  }
  /**
   * The downward arrow starts from a thought in a record, when core beliefs are in My steps.
   * Once per thought, as in CGT practice: an existing arrow is opened from its own card.
   */
  protected canArrow(t: Trail): boolean {
    return !!t.entry && !!t.thought && !t.arrows.length && this.settings.coreOn();
  }

  /** Where "test this thought" starts: from the challenge when there is a finished one. */
  protected testLink(t: Trail): string[] {
    if (t.challenge && t.done.challenge) return ['/challenge/experiment/from', t.challenge.id];
    if (t.entry && t.thought) return ['/challenge/experiment/new', t.entry.id, t.thought.id];
    return ['/challenge/experiment/new'];
  }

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
