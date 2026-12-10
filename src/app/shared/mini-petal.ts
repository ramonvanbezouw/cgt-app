import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { EMOTIONS, EmotionScores } from '../core/models';
import { petalPath } from './petal-geometry';

/**
 * A small, static petal chart for list rows, one petal per feeling like the big one.
 * Purely decorative: the row text carries the meaning. With earlier scores, those show as
 * faint petals with a thin outline, as in the big chart.
 */
@Component({
  selector: 'app-mini-petal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<svg
    viewBox="0 0 40 40"
    [attr.width]="size()"
    [attr.height]="size()"
    aria-hidden="true"
    focusable="false"
  >
    <circle cx="20" cy="20" r="18" fill="none" stroke="var(--line)" stroke-width="1" />
    @for (p of petals(); track p.e) {
      <path [attr.d]="p.d" [attr.fill]="'var(--emo-' + p.e + ')'" fill-opacity="0.85" />
    }
    @for (p of beforePetals(); track p.e) {
      <path [attr.d]="p.d" [attr.fill]="'var(--emo-' + p.e + ')'" class="before" />
    }
  </svg>`,
  styles: `
    :host {
      display: inline-flex;
      flex: none;
    }
    .before {
      fill-opacity: 0.25;
      stroke: var(--soft);
      stroke-opacity: 0.6;
      stroke-width: 0.6;
      stroke-linejoin: round;
    }
  `,
})
export class MiniPetal {
  readonly scores = input.required<EmotionScores>();
  readonly size = input(40);
  /** Earlier scores, drawn as faint outlined petals on top, like the big chart. */
  readonly before = input<EmotionScores | null>(null);

  protected readonly petals = computed(() =>
    EMOTIONS.map((e, i) => ({
      e,
      d: petalPath(i, EMOTIONS.length, this.scores()[e], 20, 20, 18),
    })).filter((p) => p.d !== null),
  );

  protected readonly beforePetals = computed(() => {
    const b = this.before();
    if (!b) return [];
    return EMOTIONS.map((e, i) => ({
      e,
      d: petalPath(i, EMOTIONS.length, b[e], 20, 20, 18),
    })).filter((p) => p.d !== null);
  });
}
