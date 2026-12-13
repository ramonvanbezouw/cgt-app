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
    /* The outcome part of an experiment card, under a thin line like the circle row. */
    .outcome {
      margin-top: 0.75rem;
      padding-top: 0.75rem;
      border-top: 1px solid var(--line);
    }
    .outcome h3 {
      margin: 0;
      font-size: 1rem;
    }
    .outcome.open h3 {
      color: var(--soft);
    }
    .two .outcome {
      margin-top: 0.6rem;
      padding-top: 0.6rem;
    }
    .two .titles > h3 {
      grid-row: 1;
      grid-column: 2 / -1;
      font-size: 0.95rem;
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
    /*
     * Two lanes: the thought on the left, what lies under it on the right. Cards get compact: the
     * icon sits beside the title and the text below it uses the full card width.
     */
    .lanes.two {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 1.25rem minmax(0, 1fr);
      align-items: start;
    }
    .lane-h {
      margin: 0 0 0.4rem 0.2rem;
      color: var(--soft);
      font-size: 0.85rem;
      font-weight: 600;
    }
    .across {
      display: flex;
      justify-content: center;
      color: var(--soft);
      /* Level with the first card's title, under the lane headings. */
      margin-top: 2.6rem;
      --icon-size: 18px;
    }
    .two .step {
      padding: 0.7rem;
      border-radius: 0.9rem;
    }
    .two .head,
    .two .toggle {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr) auto;
      grid-auto-flow: row dense;
      gap: 0 0.4rem;
      align-items: center;
      --icon-size: 18px;
    }
    .two .titles {
      display: contents;
    }
    .two .titles > * {
      grid-column: 1 / -1;
    }
    .two .head > app-icon,
    .two .toggle > app-icon:first-child {
      grid-row: 1;
      grid-column: 1;
      margin: 0;
    }
    .two .titles > h2 {
      grid-row: 1;
      grid-column: 2 / -1;
      font-size: 0.95rem;
      hyphens: auto;
    }
    /* The chevron sits in the corner, so the petal column doesn't squeeze the title. */
    .two .chev {
      position: absolute;
      top: 0.7rem;
      right: 0.5rem;
    }
    .two .head:has(> .chev) .titles > h2,
    .two .toggle .titles > h2 {
      padding-right: 1.1rem;
    }
    .two .titles > .meta {
      font-size: 0.8rem;
    }
    .two .titles > .detail {
      font-size: 0.9rem;
    }
    .two .titles > .belief {
      grid-column: 1 / 3;
      font-size: 0.95rem;
    }
    .two app-mini-petal {
      grid-column: 3;
      align-self: end;
    }
    .two .next.btn {
      width: 100%;
      justify-content: center;
      text-align: center;
    }
    .also {
      margin-top: 0.9rem;
    }
    .also ul {
      list-style: none;
      margin: 0;
      padding: 0;
    }
    .also a {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 0.3rem;
      min-height: 44px;
      padding: 0 0.2rem;
      color: var(--ink);
      font-size: 0.95rem;
      font-weight: 600;
      text-decoration: none;
      --icon-size: 18px;
    }
    .also li + li {
      border-top: 1px solid var(--line);
    }
    .also a app-icon {
      color: var(--soft);
      flex: none;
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
    return this.store.logsOfArrows(this.trail()?.arrows.map((a) => a.id) ?? []);
  });
  /**
   * Other thoughts whose arrows feed the same log: the same core belief came up under them too.
   * Seeing that across situations is the point of the core-belief lane.
   */
  protected readonly alsoUnder = computed(() => {
    const own = new Set(this.trail()?.arrows.map((a) => a.id) ?? []);
    const key = this.trail()?.key;
    const seen = new Map<
      string,
      { key: string; entryId: string; thoughtId: string; text: string }
    >();
    for (const l of this.logs()) {
      for (const id of l.arrowIds) {
        const a = own.has(id) ? undefined : this.store.getArrow(id);
        const k = a && `${a.entryId}:${a.thoughtId}`;
        if (!a || !k || k === key || seen.has(k)) continue;
        seen.set(k, { key: k, entryId: a.entryId, thoughtId: a.thoughtId, text: a.thought });
      }
    }
    return [...seen.values()];
  });

  /** Two lanes only when there is something on both sides: the thought's steps and an arrow. */
  protected twoLanes(t: Trail): boolean {
    return t.arrows.length > 0 && (!!t.entry || !!t.challenge || t.experiments.length > 0);
  }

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
