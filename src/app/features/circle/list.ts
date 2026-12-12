import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { EntriesStore } from '../../core/entries.store';
import { Circle } from '../../core/models';
import { SettingsService } from '../../core/settings.service';
import { countByRing, MiniRings } from '../../shared/circle-rings';
import { Icon } from '../../shared/icon';
import { formatDateTime } from '../dates';
import { ToolInfo } from '../../shared/tool-info';

@Component({
  selector: 'app-circle-list',
  imports: [ToolInfo, RouterLink, TranslocoPipe, Icon, MiniRings],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <div class="page-head">
        <h1 tabindex="-1" class="with-icon">
          <app-icon name="circle" />{{ 'circle.title' | transloco }}
        </h1>
        <app-tool-info tool="circle" icon="circle" />
      </div>
      <a routerLink="/circle/new" class="btn primary block big"
        ><app-icon name="plus" />{{ 'circle.new' | transloco }}</a
      >
      @if (store.circles().length) {
        <ul class="circles">
          @for (c of store.circles(); track c.id) {
            <li>
              <a [routerLink]="['/circle', c.id]">
                <app-mini-rings [items]="c.items" />
                <span class="text">
                  <span class="meta"
                    >{{ when(c) }}
                    @if (c.entryId && store.get(c.entryId)) {
                      ·
                      <span class="from"
                        ><app-icon name="fiveG" />{{ 'circle.fromRecordTag' | transloco }}</span
                      >
                    }
                    @if (c.incomplete) {
                      · <span class="badge">{{ 'circle.inProgress' | transloco }}</span>
                    }
                  </span>
                  <span class="topic">{{ c.topic || '…' }}</span>
                  <span class="meta">{{ 'circle.counts' | transloco: counts(c) }}</span>
                  @if (c.steps.length) {
                    <span class="meta">{{
                      'circle.steps.count'
                        | transloco: { done: doneCount(c), total: c.steps.length }
                    }}</span>
                  }
                </span>
              </a>
            </li>
          }
        </ul>
      } @else {
        <p class="muted">{{ 'circle.empty' | transloco }}</p>
      }
      <p class="muted small">{{ 'circle.fromRecordHint' | transloco }}</p>
    </div>
  `,
  styles: `
    .big {
      margin-bottom: 1rem;
    }
    .circles {
      list-style: none;
      margin: 0;
      padding: 0;
    }
    .circles li {
      margin-bottom: 0.5rem;
    }
    .circles a {
      display: flex;
      gap: 0.75rem;
      align-items: center;
      padding: 0.75rem 0.9rem;
      background: var(--card);
      border: 1px solid var(--line);
      border-radius: 1rem;
      color: var(--ink);
      text-decoration: none;
    }
    .text {
      flex: 1;
      min-width: 0;
    }
    .topic {
      display: block;
      font-weight: 600;
    }
    .from {
      display: inline-flex;
      align-items: center;
      gap: 0.2rem;
      --icon-size: 14px;
      vertical-align: -2px;
    }
    .meta {
      display: block;
      font-size: 0.85rem;
      color: var(--soft);
    }
  `,
})
export class CircleList {
  protected readonly store = inject(EntriesStore);
  private readonly settings = inject(SettingsService);

  protected when(c: Circle): string {
    return formatDateTime(c.createdAt, this.settings.language());
  }
  protected counts(c: Circle) {
    return countByRing(c.items);
  }
  protected doneCount(c: Circle): number {
    return c.steps.filter((s) => s.done).length;
  }
}
