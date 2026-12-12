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
import { RINGS } from '../../core/models';
import { SettingsService } from '../../core/settings.service';
import { CircleRings } from '../../shared/circle-rings';
import { ConfirmDialog } from '../../shared/confirm-dialog';
import { Icon } from '../../shared/icon';
import { MiniPetal } from '../../shared/mini-petal';
import { formatDateTime, formatDay } from '../dates';
import { ToolInfo } from '../../shared/tool-info';

/** A saved circle: the rings, the chosen steps (tick off when done) and the items per ring. */
@Component({
  selector: 'app-circle-view',
  imports: [ToolInfo, RouterLink, TranslocoPipe, Icon, CircleRings, ConfirmDialog, MiniPetal],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './view.html',
  styles: `
    .meta {
      margin: 0;
    }
    .topic {
      margin: 0 0 0.5rem;
      font-size: 1.3rem;
    }
    .steps {
      list-style: none;
      margin: 0;
      padding: 0;
    }
    .steps li {
      display: flex;
      gap: 0.5rem;
      align-items: flex-start;
      padding: 0.4rem 0;
      border-top: 1px solid var(--line);
    }
    .steps li:first-child {
      border-top: none;
    }
    .tick {
      flex: none;
      width: 44px;
      height: 44px;
      margin: -0.35rem -0.5rem -0.35rem -0.75rem;
      display: flex;
      align-items: center;
      justify-content: center;
      background: none;
      border: none;
      cursor: pointer;
    }
    .tick span {
      width: 1.25rem;
      height: 1.25rem;
      border: 2px solid var(--soft);
      border-radius: 0.35rem;
    }
    .tick[aria-pressed='true'] span {
      background: var(--acc);
      border-color: var(--acc);
      box-shadow: inset 0 0 0 3px var(--card);
    }
    .what {
      display: block;
      font-weight: 600;
    }
    .done .what {
      text-decoration: line-through;
      text-decoration-color: var(--soft);
    }
    .swatch {
      display: inline-block;
      width: 0.75rem;
      height: 0.75rem;
      border-radius: 50%;
      border: 1px solid var(--soft);
    }
    .swatch.control {
      background: var(--ring-control);
    }
    .swatch.influence {
      background: var(--ring-influence);
    }
    .swatch.none {
      background: var(--ring-none);
    }
    .group h3 {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      font-size: 0.95rem;
      margin: 1rem 0 0.35rem;
    }
    .group ul {
      list-style: none;
      margin: 0;
      padding: 0;
      background: var(--card);
      border: 1px solid var(--line);
      border-radius: 0.9rem;
    }
    .group li {
      padding: 0.6rem 0.9rem;
    }
    .group li + li {
      border-top: 1px solid var(--line);
    }
    .from-record {
      display: flex;
      gap: 0.75rem;
      align-items: center;
      padding: 0.55rem 0.9rem;
      margin: 0.5rem 0 0.75rem;
      color: var(--ink);
      text-decoration: none;
    }
    .from-record > app-icon {
      color: var(--soft);
    }
    .from-record .text {
      flex: 1;
      min-width: 0;
    }
    .from-record .chev {
      color: var(--soft);
    }
    .actions {
      justify-content: space-between;
      margin-top: 1rem;
    }
  `,
})
export class CircleView {
  private readonly store = inject(EntriesStore);
  /** False until the data is read, so "missing" doesn't flash while loading. */
  protected readonly loaded = this.store.loaded;
  private readonly settings = inject(SettingsService);
  private readonly router = inject(Router);
  private readonly i18n = inject(TranslocoService);
  private readonly confirm = viewChild.required(ConfirmDialog);

  readonly id = input.required<string>();
  protected readonly circle = computed(() => this.store.getCircle(this.id()));
  protected readonly entry = computed(() => {
    const c = this.circle();
    return c?.entryId ? this.store.get(c.entryId) : undefined;
  });
  /** The record's trail when it has exactly one thought; otherwise the record itself. */
  protected readonly recordLink = computed(() => {
    const e = this.entry();
    if (!e) return [];
    return e.thoughts.length === 1 ? ['/thoughts', e.id, e.thoughts[0].id] : ['/5g', e.id];
  });
  protected readonly fromDay = computed(() => {
    const e = this.entry();
    return e ? formatDay(e.occurredAt, this.settings.language()) : '';
  });
  protected readonly when = computed(() => {
    const c = this.circle();
    return c ? formatDateTime(c.createdAt, this.settings.language()) : '';
  });
  protected readonly groups = computed(() => {
    const items = this.circle()?.items ?? [];
    return RINGS.map((ring) => ({ ring, items: items.filter((i) => i.ring === ring) })).filter(
      (g) => g.items.length,
    );
  });
  protected readonly stepRows = computed(() => {
    const c = this.circle();
    if (!c) return [];
    return c.steps.map((s) => ({ step: s, item: c.items.find((i) => i.id === s.itemId) }));
  });

  protected async toggleDone(stepId: string): Promise<void> {
    const c = this.circle();
    if (!c) return;
    await this.store.saveCircle({
      ...c,
      steps: c.steps.map((s) => (s.id === stepId ? { ...s, done: !s.done } : s)),
    });
  }

  protected async remove(): Promise<void> {
    const t = (k: string) => this.i18n.translate(k);
    if (!(await this.confirm().ask(t('circle.confirmDelete'), t('common.delete'), true))) return;
    await this.store.deleteCircle(this.id());
    await this.router.navigate(['/circle'], { replaceUrl: true });
  }
}
