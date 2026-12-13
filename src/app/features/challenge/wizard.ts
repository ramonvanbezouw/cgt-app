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
import {
  CHALLENGE_QUESTIONS,
  Challenge,
  ChallengeQuestion,
  DISTORTIONS,
  Distortion,
  EmotionScores,
} from '../../core/models';
import { EmotionSliders } from '../../shared/emotion-sliders';
import { HelpToggle } from '../../shared/help-toggle';
import { Icon } from '../../shared/icon';
import { ToolIntro } from '../../shared/tool-intro';
import { autosave } from '../../shared/autosave';
import { ToolInfo } from '../../shared/tool-info';
import { firstUseIntro } from '../../shared/first-use-intro';
import { stepper } from '../../shared/stepper';
import { toggled } from '../../shared/lists';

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
  imports: [ToolInfo, TranslocoPipe, Icon, HelpToggle, ToolIntro, EmotionSliders],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './wizard.html',
  styleUrl: './wizard.css',
})
export class ChallengeWizard {
  private readonly store = inject(EntriesStore);
  private readonly router = inject(Router);

  /** New challenge: the entry and thought to start from. */
  readonly entryId = input<string>();
  readonly thoughtId = input<string>();
  /** Continuing a draft. */
  readonly id = input<string>();

  protected readonly questions = CHALLENGE_QUESTIONS;
  protected readonly distortions = DISTORTIONS;
  protected readonly challenge = signal<Challenge | null>(null);
  protected readonly nav = stepper(STEPS);
  protected readonly step = this.nav.step;
  protected readonly intro = firstUseIntro('challenge');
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

  private readonly autosave = autosave(this.challenge, {
    save: (v) => this.store.saveChallenge(v),
    hasContent: challengeHasContent,
    isDraft: (c) => c.incomplete,
  });

  constructor() {
    effect(() => {
      if (!this.store.loaded() || untracked(this.challenge)) return;
      const id = this.id();
      if (id) {
        const existing = this.store.getChallenge(id);
        if (existing) this.challenge.set(structuredClone(existing));
        else void this.router.navigate(['/thoughts'], { replaceUrl: true });
        return;
      }
      const from = this.store.thoughtOf(this.entryId(), this.thoughtId());
      if (from) {
        this.challenge.set(this.store.createChallenge(from.entry, from.thought));
        this.intro.offer();
      } else void this.router.navigate(['/thoughts'], { replaceUrl: true });
    });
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
    this.patch({ distortions: toggled(c.distortions, d) });
  }

  protected setEmotionsAfter(emotionsAfter: EmotionScores): void {
    this.patch({ emotionsAfter });
  }

  protected next(): void {
    if (!this.canNext()) return;
    if (this.nav.isLast()) void this.finish();
    else this.nav.forward();
  }

  protected back(): void {
    if (!this.nav.backward()) void this.close();
  }

  protected async close(): Promise<void> {
    await this.router.navigate(['/thoughts']);
  }

  private async finish(): Promise<void> {
    const c = this.challenge();
    if (!c) return;
    // Drop questions that were picked but left unanswered.
    const done: Challenge = {
      ...c,
      answers: c.answers.filter((a) => a.answer.trim()),
      incomplete: false,
    };
    this.challenge.set(done);
    await this.autosave.saveNow(done);
    await this.router.navigate(['/challenge', done.id], { replaceUrl: true });
  }
}
