import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { Router } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { EntriesStore } from '../../core/entries.store';
import { DownwardArrow, PositiveLog } from '../../core/models';
import { SettingsService } from '../../core/settings.service';
import { HelpToggle } from '../../shared/help-toggle';
import { Icon } from '../../shared/icon';
import { formatDay } from '../dates';

type Step = 'link' | 'belief' | 'rate';

/** What the new arrow's core belief can join: the running log, or another arrow's core. */
export type LinkOption =
  { kind: 'log'; log: PositiveLog } | { kind: 'arrow'; arrow: DownwardArrow } | { kind: 'new' };

/**
 * Choices for "Ken je deze overtuiging al?": the running log (unless this arrow is in it) and
 * the cores of other finished arrows that have no log yet, one per wording.
 */
export function linkOptions(
  arrow: DownwardArrow,
  arrows: readonly DownwardArrow[],
  logs: readonly PositiveLog[],
): LinkOption[] {
  const inLog = new Set(logs.flatMap((l) => l.arrowIds));
  const open = logs.find((l) => !l.closedAt);
  const out: LinkOption[] = [];
  if (open && !open.arrowIds.includes(arrow.id)) out.push({ kind: 'log', log: open });
  const seen = new Set<string>([arrow.core.trim().toLowerCase()]);
  for (const a of arrows) {
    const key = a.core.trim().toLowerCase();
    if (a.id === arrow.id || a.incomplete || !key || inLog.has(a.id) || seen.has(key)) continue;
    seen.add(key);
    out.push({ kind: 'arrow', arrow: a });
  }
  return out;
}

/**
 * Starting a positive data log from a finished downward arrow: does this core belief join one
 * found before, what would the user like to believe instead, and how much they believe both now.
 */
@Component({
  selector: 'app-log-start',
  imports: [TranslocoPipe, Icon, HelpToggle],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './start.html',
  styleUrls: ['../challenge/wizard.css', './log.css'],
})
export class LogStart {
  private readonly store = inject(EntriesStore);
  private readonly router = inject(Router);
  private readonly settings = inject(SettingsService);

  readonly arrowId = input.required<string>();
  protected readonly arrow = signal<DownwardArrow | null>(null);
  protected readonly options = signal<LinkOption[]>([]);
  /** Index into options, or -1 for "a new one". */
  protected readonly choice = signal(-1);
  protected readonly newBelief = signal('');
  protected readonly oldRating = signal(50);
  protected readonly newRating = signal(20);
  protected readonly stepIndex = signal(0);
  protected readonly examples = ['ex1', 'ex2', 'ex3'];

  protected readonly steps = computed<Step[]>(() =>
    this.options().length ? ['link', 'belief', 'rate'] : ['belief', 'rate'],
  );
  protected readonly step = computed(() => this.steps()[this.stepIndex()]);
  protected readonly running = computed(() => this.store.openLog());
  protected readonly canNext = computed(() =>
    this.step() === 'belief' ? !!this.newBelief().trim() : true,
  );

  constructor() {
    effect(() => {
      if (!this.store.loaded() || untracked(this.arrow)) return;
      const a = this.store.getArrow(this.arrowId());
      if (!a || a.incomplete || !this.settings.coreOn()) {
        void this.router.navigate(a ? ['/arrow', a.id] : ['/thoughts'], { replaceUrl: true });
        return;
      }
      const existing = this.store.logOfArrow(a.id);
      if (existing) {
        void this.router.navigate(['/log', existing.id], { replaceUrl: true });
        return;
      }
      this.arrow.set(a);
      this.oldRating.set(a.coreBelief);
      this.options.set(linkOptions(a, this.store.arrows(), this.store.logs()));
    });
  }

  protected optionTitle(o: LinkOption): string {
    return o.kind === 'log' ? o.log.oldBelief : o.kind === 'arrow' ? o.arrow.core : '';
  }

  protected day(iso: string): string {
    return formatDay(iso, this.settings.language());
  }

  protected async next(): Promise<void> {
    if (!this.canNext()) return;
    const o = this.options()[this.choice()];
    if (this.step() === 'link' && o?.kind === 'log') {
      await this.store.linkArrow(o.log.id, this.arrow()!.id);
      await this.router.navigate(['/log', o.log.id], { replaceUrl: true });
      return;
    }
    if (this.step() === 'rate') return this.begin();
    this.stepIndex.update((i) => i + 1);
    setTimeout(() => document.querySelector<HTMLElement>('main h1')?.focus());
  }

  protected back(): void {
    if (this.stepIndex() === 0) void this.close();
    else this.stepIndex.update((i) => i - 1);
  }

  protected async close(): Promise<void> {
    const a = this.arrow();
    await this.router.navigate(a ? ['/thoughts', a.entryId, a.thoughtId] : ['/thoughts']);
  }

  private async begin(): Promise<void> {
    const a = this.arrow();
    if (!a) return;
    const o = this.options()[this.choice()];
    const log = await this.store.startLog({
      oldBelief: a.core,
      newBelief: this.newBelief(),
      arrowIds: o?.kind === 'arrow' ? [a.id, o.arrow.id] : [a.id],
      old: this.oldRating(),
      new: this.newRating(),
    });
    await this.router.navigate(['/log', log.id], { replaceUrl: true });
  }
}
