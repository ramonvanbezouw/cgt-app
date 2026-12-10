import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { EntriesStore } from '../../core/entries.store';
import { Experiment } from '../../core/models';

/**
 * The Challenge tab, in two views. Experiments live here rather than in a tab of their own,
 * because in CBT an experiment grows out of a challenged thought. Challenges: drafts, strongly
 * believed thoughts still to challenge, and the helpful thoughts, each with the experiments that
 * tested it. Experiments: planned ones waiting for an outcome, drafts and finished ones.
 */
@Component({
  selector: 'app-challenge-list',
  imports: [RouterLink, TranslocoPipe],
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
    .helpful .linked {
      margin-top: 0.35rem;
      padding-top: 0.35rem;
      border-top: 1px solid var(--line);
    }
  `,
})
export class ChallengeList {
  protected readonly store = inject(EntriesStore);
  private readonly router = inject(Router);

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

  /** Experiments per challenge they grew from, so each challenge shows its follow-up. */
  protected readonly linked = computed(() => {
    const map = new Map<string, Experiment[]>();
    for (const x of [...this.store.experiments()].reverse()) {
      if (!x.challengeId) continue;
      map.set(x.challengeId, [...(map.get(x.challengeId) ?? []), x]);
    }
    return map;
  });

  protected show(view: 'challenges' | 'experiments'): void {
    void this.router.navigate([], {
      queryParams: { view: view === 'experiments' ? 'experiments' : null },
      replaceUrl: true,
    });
  }
}
