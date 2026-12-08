import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { EntriesStore } from '../../core/entries.store';
import { BEHAVIOUR_TAGS, BehaviourTag, FiveGEntry } from '../../core/models';
import { SettingsService } from '../../core/settings.service';
import { Icon } from '../../shared/icon';
import { MiniRadar } from '../../shared/mini-radar';
import { formatDateTime } from '../dates';

/** All records, newest first, with on-device search and neutral filters (no conclusions drawn). */
@Component({
  selector: 'app-fiveg-list',
  imports: [RouterLink, TranslocoPipe, Icon, MiniRadar],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './list.html',
  styles: `
    .search {
      position: relative;
      margin-bottom: 0.75rem;
    }
    .search app-icon {
      position: absolute;
      left: 0.75rem;
      top: 50%;
      transform: translateY(-50%);
      color: var(--soft);
    }
    .search input {
      padding-left: 2.5rem;
    }
    fieldset {
      border: none;
      padding: 0;
      margin: 0 0 0.75rem;
    }
    legend {
      font-weight: 600;
      font-size: 0.9rem;
      margin-bottom: 0.3rem;
    }
    .entries {
      list-style: none;
      padding: 0;
      margin: 0;
    }
    .entries a {
      display: flex;
      gap: 0.75rem;
      align-items: center;
      padding: 0.75rem;
      color: var(--ink);
      text-decoration: none;
    }
    .entries li {
      background: var(--card);
      border: 1px solid var(--line);
      border-radius: 1rem;
      margin-bottom: 0.5rem;
    }
    .text {
      flex: 1;
      min-width: 0;
    }
    .event {
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
      margin: 0;
    }
    .meta {
      font-size: 0.85rem;
      color: var(--soft);
    }
  `,
})
export class FiveGList {
  protected readonly store = inject(EntriesStore);
  private readonly settings = inject(SettingsService);
  /** Only labels that at least one record uses; unused ones would always give an empty list. */
  protected readonly usedSituations = computed(() => {
    const used = new Set(this.store.entries().flatMap((e) => e.situationTags));
    return this.store.tags().filter((t) => used.has(t));
  });
  protected readonly usedBehaviours = computed(() => {
    const used = new Set(this.store.entries().flatMap((e) => e.behaviourTags));
    return BEHAVIOUR_TAGS.filter((t) => used.has(t));
  });

  protected readonly query = signal('');
  protected readonly situations = signal<string[]>([]);
  protected readonly behaviours = signal<BehaviourTag[]>([]);

  protected readonly filtered = computed(() => {
    const q = this.query().trim().toLowerCase();
    const sit = this.situations();
    const beh = this.behaviours();
    return this.store
      .entries()
      .filter(
        (e) =>
          (!q || searchText(e).includes(q)) &&
          (!sit.length || sit.some((t) => e.situationTags.includes(t))) &&
          (!beh.length || beh.some((t) => e.behaviourTags.includes(t))),
      );
  });

  protected when(e: FiveGEntry): string {
    return formatDateTime(e.occurredAt, this.settings.language());
  }

  protected toggleSituation(t: string): void {
    this.situations.update((l) => (l.includes(t) ? l.filter((x) => x !== t) : [...l, t]));
  }

  protected toggleBehaviour(t: BehaviourTag): void {
    this.behaviours.update((l) => (l.includes(t) ? l.filter((x) => x !== t) : [...l, t]));
  }
}

function searchText(e: FiveGEntry): string {
  return [
    e.event,
    ...e.thoughts.map((t) => t.text),
    e.behaviour,
    e.consequenceShort,
    e.consequenceLong,
    ...e.situationTags,
  ]
    .join('\n')
    .toLowerCase();
}
