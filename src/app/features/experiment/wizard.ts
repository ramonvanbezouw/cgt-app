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
import { Experiment, PREDICTION_RESULTS } from '../../core/models';
import { SettingsService } from '../../core/settings.service';
import { HelpToggle } from '../../shared/help-toggle';
import { Icon } from '../../shared/icon';
import { ToolIntro } from '../../shared/tool-intro';

type Phase = 'plan' | 'outcome';
type Step = 'thought' | 'prediction' | 'plan' | 'outcome' | 'compare' | 'rerate';
const STEPS: Record<Phase, Step[]> = {
  plan: ['thought', 'prediction', 'plan'],
  outcome: ['outcome', 'compare', 'rerate'],
};

/** True once the user has written something, so an untouched experiment isn't saved as a draft. */
export function experimentHasContent(x: Experiment): boolean {
  return (
    !!x.prediction.trim() ||
    !!x.plan.trim() ||
    (!x.thoughtId && !!x.thought.trim()) ||
    x.stage !== 'draft'
  );
}

/**
 * Gedragsexperiment, one step per screen. Two phases: the plan before (thought, prediction,
 * plan) and the outcome afterwards (what happened, did it come true, re-rate). Drafts save
 * automatically.
 */
@Component({
  selector: 'app-experiment-wizard',
  imports: [TranslocoPipe, Icon, HelpToggle, ToolIntro],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './wizard.html',
  styleUrl: '../challenge/wizard.css',
  styles: `
    .segmented {
      display: flex;
      margin-bottom: 1.25rem;
    }
    .segmented button {
      flex: 1;
    }
    .keep {
      display: flex;
      gap: 0.6rem;
      align-items: flex-start;
      margin-top: 1rem;
    }
    .keep input {
      width: 1.25rem;
      height: 1.25rem;
      margin-top: 0.15rem;
      accent-color: var(--acc);
    }
    .recap-list {
      margin: 0 0 1rem;
    }
    .recap-list dd {
      margin: 0 0 0.6rem;
      white-space: pre-wrap;
    }
    .optional-title {
      margin-top: 1.5rem;
    }
  `,
})
export class ExperimentWizard {
  private readonly store = inject(EntriesStore);
  private readonly router = inject(Router);
  private readonly settings = inject(SettingsService);

  /** From route data: which half of the experiment is filled in. */
  readonly phase = input<Phase>('plan');
  /** New, from a thought in a 5G entry. */
  readonly entryId = input<string>();
  readonly thoughtId = input<string>();
  /** New, from a finished challenge. */
  readonly challengeId = input<string>();
  /** Continuing a draft, editing the plan, or filling in the outcome. */
  readonly id = input<string>();

  protected readonly results = PREDICTION_RESULTS;
  protected readonly experiment = signal<Experiment | null>(null);
  protected readonly stepIndex = signal(0);
  protected readonly showIntro = signal(false);
  protected readonly steps = computed(() => STEPS[this.phase()]);
  protected readonly step = computed(() => this.steps()[this.stepIndex()]);
  protected readonly isLast = computed(() => this.stepIndex() === this.steps().length - 1);
  protected readonly challenge = computed(() => {
    const x = this.experiment();
    return x?.challengeId ? this.store.getChallenge(x.challengeId) : undefined;
  });
  protected readonly canNext = computed(() => {
    const x = this.experiment();
    if (!x) return false;
    switch (this.step()) {
      case 'thought':
        return !!x.thought.trim();
      case 'prediction':
        return !!x.prediction.trim() && !!x.notice.trim();
      case 'plan':
        return !!x.plan.trim();
      case 'outcome':
        return !!x.outcome.trim();
      case 'compare':
        return !!x.result && !!x.lesson.trim();
      default:
        return true;
    }
  });

  private saveTimer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    effect(() => {
      if (!this.store.loaded() || untracked(this.experiment)) return;
      const id = this.id();
      if (id) {
        const existing = this.store.getExperiment(id);
        // A finished experiment stays as it was.
        if (existing && existing.stage !== 'done') {
          if (this.phase() === 'outcome' && existing.stage === 'draft') {
            void this.router.navigate(['/challenge/experiment', id, 'plan'], { replaceUrl: true });
            return;
          }
          this.experiment.set(structuredClone(existing));
        } else {
          void this.router.navigate(existing ? ['/challenge/experiment', id] : ['/challenge'], {
            replaceUrl: true,
          });
        }
        return;
      }
      const challenge = this.challengeId()
        ? this.store.getChallenge(this.challengeId()!)
        : undefined;
      const entry = this.entryId() ? this.store.get(this.entryId()!) : undefined;
      const thought = entry?.thoughts.find((t) => t.id === this.thoughtId());
      if ((this.challengeId() && !challenge) || (this.entryId() && !thought)) {
        void this.router.navigate(['/challenge'], { replaceUrl: true });
        return;
      }
      this.experiment.set(this.store.createExperiment({ entry, thought, challenge }));
      this.showIntro.set(!this.settings.settings().seenIntro['experiment']);
    });

    effect(() => {
      const x = this.experiment();
      if (!x || !experimentHasContent(x)) return;
      clearTimeout(this.saveTimer);
      this.saveTimer = setTimeout(() => void this.persist(x), 400);
    });

    inject(DestroyRef).onDestroy(() => {
      clearTimeout(this.saveTimer);
      const x = this.experiment();
      if (x && x.stage !== 'done' && experimentHasContent(x)) void this.persist(x);
    });
  }

  protected patch(p: Partial<Experiment>): void {
    this.experiment.update((x) => {
      if (!x) return x;
      const next = { ...x, ...p };
      // Until the outcome is filled in, re-rating starts at the belief from the plan.
      if ('beliefBefore' in p && this.phase() === 'plan') next.beliefAfter = next.beliefBefore;
      return next;
    });
  }

  protected async closeIntro(): Promise<void> {
    this.showIntro.set(false);
    await this.settings.markIntroSeen('experiment');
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
    const x = this.experiment();
    const saved = x && this.store.getExperiment(x.id);
    await this.router.navigate(
      saved && saved.stage !== 'draft' ? ['/challenge/experiment', x.id] : ['/challenge'],
      { queryParams: saved && saved.stage !== 'draft' ? {} : { view: 'experiments' } },
    );
  }

  private async finish(): Promise<void> {
    const x = this.experiment();
    if (!x) return;
    clearTimeout(this.saveTimer);
    const done: Experiment =
      this.phase() === 'plan'
        ? { ...x, stage: x.stage === 'draft' ? 'planned' : x.stage }
        : { ...x, stage: 'done', doneAt: new Date().toISOString() };
    this.experiment.set(done);
    await this.persist(done);
    await this.router.navigate(['/challenge/experiment', done.id], { replaceUrl: true });
  }

  private async persist(x: Experiment): Promise<void> {
    try {
      await this.store.saveExperiment(x);
    } catch {
      // Locked in the meantime; the draft stays in memory and is saved on the next change.
    }
  }

  private focusHeading(): void {
    setTimeout(() => document.querySelector<HTMLElement>('main h1')?.focus());
  }
}
