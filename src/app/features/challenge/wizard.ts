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
import {
  CHALLENGE_QUESTIONS,
  Challenge,
  ChallengeQuestion,
  DISTORTIONS,
  Distortion,
  EmotionScores,
} from '../../core/models';
import { SettingsService } from '../../core/settings.service';
import { EmotionSliders } from '../../shared/emotion-sliders';
import { HelpToggle } from '../../shared/help-toggle';
import { Icon } from '../../shared/icon';
import { ToolIntro } from '../../shared/tool-intro';
import { flushBeforeLock } from '../../shared/flush-before-lock';

type Step = 'thought' | 'questions' | 'distortions' | 'helpful' | 'rerate';
const STEPS: Step[] = ['thought', 'questions', 'distortions', 'helpful', 'rerate'];

/** True once the user has written something, so an untouched challenge isn't saved as a draft. */
export function challengeHasContent(c: Challenge): boolean {
  return (
    c.answers.some((a) => a.answer.trim()) || c.distortions.length > 0 || !!c.helpfulThought.trim()
  );
}

/**
 * Challenging one thought from a 5G entry, one step per screen. Drafts are saved automatically
 * and show up as "in progress" in the Challenge tab.
 */
@Component({
  selector: 'app-challenge-wizard',
  imports: [TranslocoPipe, Icon, HelpToggle, ToolIntro, EmotionSliders],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './wizard.html',
  styleUrl: './wizard.css',
})
export class ChallengeWizard {
  private readonly store = inject(EntriesStore);
  private readonly router = inject(Router);
  private readonly settings = inject(SettingsService);

  /** New challenge: the entry and thought to start from. */
  readonly entryId = input<string>();
  readonly thoughtId = input<string>();
  /** Continuing a draft. */
  readonly id = input<string>();

  protected readonly steps = STEPS;
  protected readonly questions = CHALLENGE_QUESTIONS;
  protected readonly distortions = DISTORTIONS;
  protected readonly challenge = signal<Challenge | null>(null);
  protected readonly stepIndex = signal(0);
  protected readonly showIntro = signal(!this.settings.settings().seenIntro['challenge']);
  protected readonly step = computed(() => STEPS[this.stepIndex()]);
  protected readonly isLast = computed(() => this.stepIndex() === STEPS.length - 1);
  protected readonly entry = computed(() => {
    const c = this.challenge();
    return c ? this.store.get(c.entryId) : undefined;
  });
  protected readonly answeredCount = computed(
    () => this.challenge()?.answers.filter((a) => a.answer.trim()).length ?? 0,
  );
  protected readonly canNext = computed(() => {
    const c = this.challenge();
    if (!c) return false;
    if (this.step() === 'questions') return this.answeredCount() > 0;
    if (this.step() === 'helpful') return !!c.helpfulThought.trim();
    return true;
  });

  private saveTimer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    effect(() => {
      if (!this.store.loaded() || untracked(this.challenge)) return;
      const id = this.id();
      if (id) {
        const existing = this.store.getChallenge(id);
        if (existing) this.challenge.set(structuredClone(existing));
        else void this.router.navigate(['/challenge'], { replaceUrl: true });
        return;
      }
      const entry = this.store.get(this.entryId() ?? '');
      const thought = entry?.thoughts.find((t) => t.id === this.thoughtId());
      if (entry && thought) this.challenge.set(this.store.createChallenge(entry, thought));
      else void this.router.navigate(['/challenge'], { replaceUrl: true });
    });

    effect(() => {
      const c = this.challenge();
      if (!c || !challengeHasContent(c)) return;
      clearTimeout(this.saveTimer);
      this.saveTimer = setTimeout(() => void this.persist(c), 400);
    });

    const flush = () => {
      clearTimeout(this.saveTimer);
      const c = this.challenge();
      if (c && c.incomplete && challengeHasContent(c)) void this.persist(c);
    };
    inject(DestroyRef).onDestroy(flush);
    flushBeforeLock(flush);
  }

  protected patch(p: Partial<Challenge>): void {
    this.challenge.update((c) => (c ? { ...c, ...p } : c));
  }

  protected isChosen(q: ChallengeQuestion): boolean {
    return !!this.challenge()?.answers.some((a) => a.question === q);
  }

  protected answerOf(q: ChallengeQuestion): string {
    return this.challenge()?.answers.find((a) => a.question === q)?.answer ?? '';
  }

  protected toggleQuestion(q: ChallengeQuestion): void {
    const c = this.challenge();
    if (!c) return;
    const answers = this.isChosen(q)
      ? c.answers.filter((a) => a.question !== q)
      : [...c.answers, { question: q, answer: '' }];
    this.patch({ answers });
  }

  protected setAnswer(q: ChallengeQuestion, answer: string): void {
    const c = this.challenge();
    if (c) this.patch({ answers: c.answers.map((a) => (a.question === q ? { ...a, answer } : a)) });
  }

  protected toggleDistortion(d: Distortion): void {
    const c = this.challenge();
    if (!c) return;
    const list = c.distortions.includes(d)
      ? c.distortions.filter((x) => x !== d)
      : [...c.distortions, d];
    this.patch({ distortions: list });
  }

  protected setEmotionsAfter(emotionsAfter: EmotionScores): void {
    this.patch({ emotionsAfter });
  }

  protected async closeIntro(): Promise<void> {
    this.showIntro.set(false);
    await this.settings.markIntroSeen('challenge');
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
    await this.router.navigate(['/challenge']);
  }

  private async finish(): Promise<void> {
    const c = this.challenge();
    if (!c) return;
    clearTimeout(this.saveTimer);
    // Drop questions that were picked but left unanswered.
    const done: Challenge = {
      ...c,
      answers: c.answers.filter((a) => a.answer.trim()),
      incomplete: false,
    };
    this.challenge.set(done);
    await this.persist(done);
    await this.router.navigate(['/challenge', done.id], { replaceUrl: true });
  }

  private async persist(c: Challenge): Promise<void> {
    try {
      await this.store.saveChallenge(c);
    } catch {
      // Locked in the meantime; the draft stays in memory and is saved on the next change.
    }
  }

  private focusHeading(): void {
    setTimeout(() => document.querySelector<HTMLElement>('main h1')?.focus());
  }
}
