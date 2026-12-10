import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { EntriesStore } from '../core/entries.store';
import { Circle } from '../core/models';
import { countByRing, MiniRings } from './circle-rings';
import { Icon } from './icon';

/**
 * The circles made from one record, or a quiet "make a circle" row when there is none. A circle sorts
 * what is in your hands about the situation, so it hangs off the record, not off a single thought.
 */
@Component({
  selector: 'app-circle-links',
  imports: [RouterLink, TranslocoPipe, MiniRings, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (c of circles(); track c.id) {
      <a
        class="row-link"
        [routerLink]="c.incomplete ? ['/circle', c.id, 'edit'] : ['/circle', c.id]"
      >
        <app-mini-rings [size]="40" [items]="c.items" />
        <span class="text">
          <span class="name">{{ 'circle.title' | transloco }}</span>
          <span class="meta">
            {{ 'circle.counts' | transloco: counts(c) }} ·
            @if (c.incomplete) {
              {{ 'circle.inProgress' | transloco }}
            } @else if (c.steps.length) {
              {{ 'circle.steps.count' | transloco: { done: doneCount(c), total: c.steps.length } }}
            } @else {
              {{ 'circle.steps.noSteps' | transloco }}
            }
          </span>
        </span>
        <app-icon name="next" class="chev" />
      </a>
    } @empty {
      <a class="row-link make" [routerLink]="['/circle/new', entryId()]">
        <app-mini-rings [size]="40" />
        <span class="text">
          <span class="name">{{ 'circle.make' | transloco }}</span>
          <span class="meta">{{ 'circle.makeHint' | transloco }}</span>
        </span>
        <app-icon name="next" class="chev" />
      </a>
    }
  `,
  styles: `
    :host {
      display: block;
    }
    .row-link {
      position: relative;
      z-index: 1;
      display: flex;
      gap: 0.75rem;
      align-items: center;
      padding: 0.6rem 0;
      color: var(--ink);
      text-decoration: none;
    }
    .row-link + .row-link {
      border-top: 1px solid var(--line);
    }
    .row-link:focus-visible {
      outline: 2px solid var(--acc);
      outline-offset: 2px;
      border-radius: 8px;
    }
    .text {
      flex: 1;
      min-width: 0;
    }
    .name {
      display: block;
      font-weight: 600;
    }
    .make .name {
      color: var(--acc);
    }
    .meta {
      display: block;
      font-size: 0.85rem;
      color: var(--soft);
    }
    .chev {
      color: var(--soft);
    }
  `,
})
export class CircleLinks {
  private readonly store = inject(EntriesStore);
  readonly entryId = input.required<string>();
  protected readonly circles = computed(() => this.store.circlesFor(this.entryId()));

  protected counts(c: Circle) {
    return countByRing(c.items);
  }
  protected doneCount(c: Circle): number {
    return c.steps.filter((s) => s.done).length;
  }
}
