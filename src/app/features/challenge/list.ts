import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { EntriesStore } from '../../core/entries.store';

/** The Challenge tab: drafts, strongly believed thoughts still to challenge, and the helpful thoughts. */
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
    .helpful .meta {
      font-size: 0.85rem;
      color: var(--soft);
      margin: 0;
    }
  `,
})
export class ChallengeList {
  protected readonly store = inject(EntriesStore);
  protected readonly drafts = computed(() => this.store.challenges().filter((c) => c.incomplete));
  /** Pinned first, then newest. */
  protected readonly helpful = computed(() =>
    this.store
      .challenges()
      .filter((c) => !c.incomplete)
      .sort((a, b) => (b.pinnedAt ?? '').localeCompare(a.pinnedAt ?? '')),
  );
}
