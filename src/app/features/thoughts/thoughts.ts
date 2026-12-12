import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { EntriesStore } from '../../core/entries.store';
import { FiveGEntry } from '../../core/models';
import { SettingsService } from '../../core/settings.service';
import { Icon } from '../../shared/icon';
import { MiniPetal } from '../../shared/mini-petal';
import { formatDay, formatDaySpan } from '../dates';
import { Trail, trailLink, visibleSteps } from '../trail/trail-model';
import { TrailsService } from '../trail/trails.service';
import { ToolInfo } from '../../shared/tool-info';

type Card =
  | { kind: 'trail'; key: string; at: string; trail: Trail }
  | { kind: 'record'; key: string; at: string; entry: FiveGEntry };

/**
 * The Gedachten tab: every thought as a trail card, from the record it came from through its
 * challenge and experiments. One place instead of separate record and challenge tabs. Search and
 * label filters stay neutral: the user looks for patterns, the app draws no conclusions.
 */
@Component({
  selector: 'app-thoughts',
  imports: [ToolInfo, RouterLink, TranslocoPipe, Icon, MiniPetal],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './thoughts.html',
  styleUrl: './thoughts.css',
})
export class ThoughtsPage {
  protected readonly store = inject(EntriesStore);
  protected readonly settings = inject(SettingsService);
  private readonly i18n = inject(TranslocoService);
  private readonly trails = inject(TrailsService);

  /** Records that have a circle of influence made from them; their cards show a small mark. */
  private readonly circleEntryIds = computed(
    () => new Set(this.store.circles().flatMap((c) => (c.entryId ? [c.entryId] : []))),
  );

  protected readonly query = signal('');
  protected readonly situations = signal<string[]>([]);
  protected readonly behaviours = signal<string[]>([]);
  protected readonly filtering = computed(
    () => !!this.query().trim() || !!this.situations().length || !!this.behaviours().length,
  );

  /** Only labels that at least one record uses; unused ones would always give an empty list. */
  protected readonly usedSituations = computed(() => {
    const used = new Set(this.store.entries().flatMap((e) => e.situationTags));
    return this.store.tags().filter((t) => used.has(t));
  });
  protected readonly usedBehaviours = computed(() => {
    const used = new Set(this.store.entries().flatMap((e) => e.behaviourTags));
    return this.store.behaviourTags().filter((t) => used.has(t));
  });

  /** Unfinished work of any kind: records, challenges and experiment plans. */
  protected readonly unfinished = computed(() => [
    ...this.store
      .entries()
      .filter((e) => e.incomplete)
      .map((e) => ({ key: e.id, text: e.event || '…', link: ['/5g', e.id] })),
    ...this.store
      .challenges()
      .filter((c) => c.incomplete)
      .map((c) => ({ key: c.id, text: c.thoughtText, link: ['/challenge', c.id] })),
    ...this.store
      .experiments()
      .filter((x) => x.stage === 'draft')
      .map((x) => ({
        key: x.id,
        text: x.thought || '…',
        link: ['/challenge/experiment', x.id],
      })),
  ]);

  private readonly cards = computed<Card[]>(() => {
    const trails = this.trails
      .all()
      .map((t): Card => ({ kind: 'trail', key: t.key, at: t.lastAt, trail: t }));
    // Records without a thought (often good moments) stay findable too.
    const records = this.store
      .entries()
      .filter((e) => !e.incomplete && !e.thoughts.some((t) => t.text.trim()))
      .map((e): Card => ({ kind: 'record', key: e.id, at: e.occurredAt, entry: e }));
    return [...trails, ...records].sort((a, b) => b.at.localeCompare(a.at));
  });

  protected readonly filtered = computed(() => {
    const q = this.query().trim().toLowerCase();
    const sit = this.situations();
    const beh = this.behaviours();
    return this.cards().filter((c) => {
      const e = c.kind === 'record' ? c.entry : c.trail.entry;
      if ((sit.length || beh.length) && !e) return false;
      if (sit.length && !sit.some((t) => e!.situationTags.includes(t))) return false;
      if (beh.length && !beh.some((t) => e!.behaviourTags.includes(t))) return false;
      return !q || searchText(c).includes(q);
    });
  });

  /** "My helpful thoughts": pinned first, then newest. */
  protected readonly helpful = computed(() =>
    [...this.store.helpful()].sort(
      (a, b) =>
        (b.pinnedAt ?? '').localeCompare(a.pinnedAt ?? '') ||
        b.createdAt.localeCompare(a.createdAt),
    ),
  );

  protected hasCircle(c: Card): boolean {
    const e = c.kind === 'record' ? c.entry : c.trail.entry;
    return !!e && this.circleEntryIds().has(e.id);
  }

  /** The thought's downward arrow, as a mark: 'done' once one is finished, 'open' while started. */
  protected arrowOf(c: Card): 'done' | 'open' | null {
    if (c.kind !== 'trail' || !c.trail.arrows.length) return null;
    return c.trail.done.arrow ? 'done' : 'open';
  }

  protected link(t: Trail): string[] {
    return trailLink(t);
  }

  /**
   * Only downward arrows are left of this thought (its record is gone): there is no belief
   * rating of the thought itself to show.
   */
  protected onlyArrows(t: Trail): boolean {
    return !t.thought && !t.challenge && !t.experiments.length;
  }
  protected span(t: Trail): string {
    return formatDaySpan(t.firstAt, t.lastAt, this.settings.language());
  }

  protected day(iso: string): string {
    return formatDay(iso, this.settings.language());
  }

  protected beliefLine(t: Trail): string {
    return t.beliefLatest === null
      ? this.i18n.translate('trail.belief', { value: t.beliefStart })
      : this.i18n.translate('trail.beliefChange', { before: t.beliefStart, after: t.beliefLatest });
  }

  /** Step icons for a card; switched-off tools drop out unless the trail already used them. */
  protected stepsOf(t: Trail) {
    return visibleSteps(t, this.trails.tools());
  }

  /** The step icons, as text for screen readers. */
  protected stepsText(t: Trail): string {
    const tr = (k: string) => this.i18n.translate(k);
    return this.stepsOf(t)
      .map(
        (s) => `${tr('trail.steps.' + s)}: ${tr(t.done[s] ? 'trail.stepDone' : 'trail.stepOpen')}`,
      )
      .join(', ');
  }

  protected toggleSituation(t: string): void {
    this.situations.update((l) => toggled(l, t));
  }

  protected toggleBehaviour(t: string): void {
    this.behaviours.update((l) => toggled(l, t));
  }
}

function toggled(list: string[], item: string): string[] {
  return list.includes(item) ? list.filter((x) => x !== item) : [...list, item];
}

function searchText(c: Card): string {
  const e = c.kind === 'record' ? c.entry : c.trail.entry;
  const parts: string[] = e
    ? [
        e.event,
        ...e.thoughts.map((t) => t.text),
        e.behaviour,
        e.consequenceShort,
        e.consequenceLong,
        ...e.situationTags,
      ]
    : [];
  if (c.kind === 'trail') {
    const t = c.trail;
    parts.push(t.thoughtText, t.challenge?.helpfulThought ?? '');
    for (const x of t.experiments) parts.push(x.prediction, x.plan, x.outcome, x.lesson);
  }
  return parts.join('\n').toLowerCase();
}
