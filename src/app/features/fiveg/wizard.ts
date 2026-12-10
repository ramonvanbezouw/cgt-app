import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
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
import { FiveGEntry } from '../../core/models';
import { SettingsService } from '../../core/settings.service';
import { HelpToggle } from '../../shared/help-toggle';
import { Icon } from '../../shared/icon';
import {
  BehaviourFields,
  ConsequencesFields,
  EventFields,
  FeelingsFields,
  ThoughtsFields,
  hasContent,
  isComplete,
} from './fields';
import { ToolIntro } from '../../shared/tool-intro';
import { flushBeforeLock } from '../../shared/flush-before-lock';

type Step = 'event' | 'thoughts' | 'feelings' | 'behaviour' | 'consequences';
const FULL: Step[] = ['event', 'thoughts', 'feelings', 'behaviour', 'consequences'];
const QUICK: Step[] = ['event', 'feelings'];

/**
 * New record: one G per screen. Drafts are saved automatically while typing, so nothing is lost
 * if the app is closed; unfinished records show up under "To finish".
 */
@Component({
  selector: 'app-wizard',
  imports: [
    TranslocoPipe,
    Icon,
    HelpToggle,
    ToolIntro,
    EventFields,
    ThoughtsFields,
    FeelingsFields,
    BehaviourFields,
    ConsequencesFields,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './wizard.html',
  styles: `
    .progress {
      height: 4px;
      background: var(--track);
      border-radius: 2px;
      overflow: hidden;
      margin-bottom: 1rem;
    }
    .progress span {
      display: block;
      height: 100%;
      background: var(--acc);
    }
    .head {
      flex-wrap: wrap;
    }
    .hint {
      color: var(--soft);
    }
    .foot {
      position: sticky;
      bottom: 0;
      display: flex;
      gap: 0.5rem;
      justify-content: space-between;
      background: var(--bg);
      padding: 0.75rem 0 max(0.75rem, env(safe-area-inset-bottom));
      margin-top: 1.5rem;
    }
    .foot .btn.primary {
      flex: 1;
    }
  `,
})
export class Wizard {
  private readonly store = inject(EntriesStore);
  private readonly router = inject(Router);
  private readonly settings = inject(SettingsService);

  readonly mode = input<'full' | 'quick'>('full');
  readonly id = input<string>();

  protected readonly entry = signal<FiveGEntry | null>(null);
  protected readonly stepIndex = signal(0);
  protected readonly showIntro = signal(!this.settings.settings().seenIntro['fiveG']);
  protected readonly steps = computed(() => (this.mode() === 'quick' ? QUICK : FULL));
  protected readonly step = computed(() => this.steps()[this.stepIndex()]);
  protected readonly isLast = computed(() => this.stepIndex() === this.steps().length - 1);
  protected readonly canNext = computed(() => {
    const e = this.entry();
    if (!e) return false;
    if (this.step() === 'event') return !!e.event.trim();
    if (this.step() === 'consequences') return !!e.consequenceShort.trim();
    return true;
  });

  private saveTimer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    // Create or load the entry once the store is ready.
    effect(() => {
      if (!this.store.loaded() || untracked(this.entry)) return;
      const id = this.id();
      const existing = id ? this.store.get(id) : undefined;
      if (id && !existing) {
        void this.router.navigate(['/thoughts'], { replaceUrl: true });
        return;
      }
      this.entry.set(existing ? structuredClone(existing) : this.store.create());
    });

    // Autosave drafts shortly after each change.
    effect(() => {
      const e = this.entry();
      if (!e || !hasContent(e)) return;
      clearTimeout(this.saveTimer);
      this.saveTimer = setTimeout(() => void this.persist(e), 400);
    });

    const flush = () => {
      clearTimeout(this.saveTimer);
      const e = this.entry();
      if (e && hasContent(e) && e.incomplete) void this.persist(e);
    };
    inject(DestroyRef).onDestroy(flush);
    flushBeforeLock(flush);
  }

  protected setEntry(e: FiveGEntry): void {
    this.entry.set(e);
  }

  protected async closeIntro(): Promise<void> {
    this.showIntro.set(false);
    await this.settings.markIntroSeen('fiveG');
  }

  protected next(): void {
    if (!this.canNext()) return;
    if (this.isLast()) {
      void this.finish();
    } else {
      this.stepIndex.update((i) => i + 1);
      this.focusHeading();
    }
  }

  protected back(): void {
    if (this.stepIndex() === 0) {
      void this.close();
    } else {
      this.stepIndex.update((i) => i - 1);
      this.focusHeading();
    }
  }

  protected async close(): Promise<void> {
    await this.router.navigate(['/']);
  }

  private async finish(): Promise<void> {
    const e = this.entry();
    if (!e) return;
    clearTimeout(this.saveTimer);
    const done: FiveGEntry = { ...e, incomplete: this.mode() === 'quick' ? true : !isComplete(e) };
    this.entry.set(done);
    await this.persist(done);
    await this.router.navigate(['/5g', done.id], { replaceUrl: true });
  }

  private async persist(e: FiveGEntry): Promise<void> {
    try {
      await this.store.save(e);
    } catch {
      // The app locked in the meantime; the in-memory draft is kept and saved on the next change.
    }
  }

  private focusHeading(): void {
    setTimeout(() => document.querySelector<HTMLElement>('main h1')?.focus());
  }
}
