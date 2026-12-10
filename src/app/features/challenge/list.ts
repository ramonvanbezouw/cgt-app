import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { EntriesStore } from '../../core/entries.store';
import { SettingsService } from '../../core/settings.service';
import { Icon } from '../../shared/icon';
import { MiniPetal } from '../../shared/mini-petal';
import { formatDaySpan } from '../dates';
import { buildTrail, Trail, TRAIL_STEPS } from '../trail/trail-model';

/**
 * The Challenge tab, in two views. Experiments live here rather than in a tab of their own,
 * because in CBT an experiment grows out of a challenged thought. Challenges: drafts, strongly
 * believed thoughts still to challenge, a trail card per challenged thought, and the helpful
 * thoughts. Experiments: planned ones waiting for an outcome, drafts and finished ones.
 */
@Component({
  selector: 'app-challenge-list',
  imports: [RouterLink, TranslocoPipe, Icon, MiniPetal],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './list.html',
  styles: `
    .links {
      list-style: none;
      margin: 0;
      padding: 0;
    }
    .links li {
      padding: 0.6rem 0;
      border-top: 1px solid var(--line);
      display: flex;
      gap: 0.5rem;
      align-items: center;
    }
    .links li:first-child {
      border-top: none;
    }
    .links .text {
      flex: 1;
      min-width: 0;
    }
    .links a.text {
      color: var(--ink);
      text-decoration-color: var(--line);
    }
    .helpful {
      list-style: none;
      margin: 0;
      padding: 0;
    }
    .helpful li {
      margin-bottom: 0.5rem;
    }
    .helpful a {
      display: block;
      color: var(--ink);
      text-decoration: none;
    }
    .helpful .main {
      font-weight: 600;
      font-size: 1.05rem;
      margin: 0 0 0.25rem;
    }
    .view {
      display: flex;
      margin-bottom: 1rem;
    }
    .view button {
      flex: 1;
    }
    .new {
      margin-bottom: 1rem;
    }
    .helpful .meta {
      font-size: 0.85rem;
      color: var(--soft);
      margin: 0;
    }
    .trails {
      list-style: none;
      margin: 0 0 1.25rem;
      padding: 0;
    }
    .trails li {
      position: relative;
      display: flex;
      gap: 0.85rem;
      align-items: center;
      margin-bottom: 0.5rem;
    }
    .trail-text {
      flex: 1;
      min-width: 0;
    }
    .trail-text p {
      margin: 0.15rem 0 0;
    }
    a.stretch {
      color: var(--ink);
      font-weight: 600;
      text-decoration: none;
    }
    a.stretch::after {
      content: '';
      position: absolute;
      inset: 0;
      border-radius: inherit;
    }
    a.stretch:focus-visible {
      outline: none;
    }
    a.stretch:focus-visible::after {
      outline: 2px solid var(--acc);
      outline-offset: 2px;
    }
    .soft {
      color: var(--soft);
      font-size: 0.9rem;
    }
    .step-icons {
      display: flex;
      align-items: center;
      gap: 0.3rem;
      --icon-size: 18px;
    }
    .step-icons .faded {
      opacity: 0.35;
    }
  `,
})
export class ChallengeList {
  protected readonly store = inject(EntriesStore);
  private readonly router = inject(Router);
  private readonly settings = inject(SettingsService);
  private readonly i18n = inject(TranslocoService);

  /** From the query string: which view is shown. */
  readonly view = input<string>();
  protected readonly experimentsView = computed(() => this.view() === 'experiments');

  protected readonly drafts = computed(() => this.store.challenges().filter((c) => c.incomplete));
  /** Pinned first, then newest. */
  protected readonly helpful = computed(() =>
    [...this.store.helpful()].sort(
      (a, b) =>
        (b.pinnedAt ?? '').localeCompare(a.pinnedAt ?? '') ||
        b.createdAt.localeCompare(a.createdAt),
    ),
  );

  protected readonly experimentDrafts = computed(() =>
    this.store.experiments().filter((x) => x.stage === 'draft'),
  );
  protected readonly experimentsDone = computed(() =>
    this.store.experiments().filter((x) => x.stage === 'done'),
  );

  /** One trail per finished challenge, latest activity first. */
  protected readonly trails = computed(() =>
    this.store
      .challenges()
      .filter((c) => !c.incomplete)
      .map((c) => buildTrail(c, this.store.get(c.entryId), this.store.experiments()))
      .sort((a, b) => b.lastAt.localeCompare(a.lastAt)),
  );
  protected readonly steps = TRAIL_STEPS;

  protected span(t: Trail): string {
    const from = t.entry?.occurredAt ?? t.challenge.createdAt;
    return formatDaySpan(from, t.lastAt, this.settings.language());
  }

  /** The step icons, as text for screen readers. */
  protected stepsText(t: Trail): string {
    const tr = (k: string) => this.i18n.translate(k);
    return TRAIL_STEPS.map(
      (s) => `${tr('trail.steps.' + s)}: ${tr(t.done[s] ? 'trail.stepDone' : 'trail.stepOpen')}`,
    ).join(', ');
  }

  protected show(view: 'challenges' | 'experiments'): void {
    void this.router.navigate([], {
      queryParams: { view: view === 'experiments' ? 'experiments' : null },
      replaceUrl: true,
    });
  }
}
