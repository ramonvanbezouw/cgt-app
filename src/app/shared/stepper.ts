import { Signal, WritableSignal, computed, isSignal, signal } from '@angular/core';
import { focusInMain } from './dom';

/** The step a wizard is on, one screen per step. */
export interface Stepper<S> {
  /** Position of the current step, from 0. */
  readonly index: WritableSignal<number>;
  readonly step: Signal<S>;
  readonly total: Signal<number>;
  readonly isLast: Signal<boolean>;
  /** To the next step, with focus on the new screen's heading. */
  forward(): void;
  /** To the step before, with focus on its heading. False on the first step: nothing changed. */
  backward(): boolean;
}

/**
 * Step state shared by the wizards (5G, challenge, experiment, positive log). The step list may
 * be a signal when it depends on the situation (an experiment's phase, a log's options).
 */
export function stepper<S>(steps: readonly S[] | Signal<readonly S[]>): Stepper<S> {
  const list = isSignal(steps) ? steps : () => steps;
  const index = signal(0);
  const total = computed(() => list().length);
  return {
    index,
    step: computed(() => list()[index()]),
    total,
    isLast: computed(() => index() === total() - 1),
    forward() {
      index.update((i) => Math.min(i + 1, total() - 1));
      focusInMain();
    },
    backward() {
      if (index() === 0) return false;
      index.update((i) => i - 1);
      focusInMain();
      return true;
    },
  };
}
