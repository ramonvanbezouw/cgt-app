import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { EMOTIONS, EmotionScores } from '../core/models';
import { petalPath } from './petal-geometry';

/**
 * A small, static petal chart for list rows, one petal per feeling like the big one.
 * Purely decorative: the row text carries the meaning.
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
  </svg>`,
  styles: `
    :host {
      display: inline-flex;
      flex: none;
    }
  `,
})
export class MiniPetal {
  readonly scores = input.required<EmotionScores>();
  readonly size = input(40);

  protected readonly petals = computed(() =>
    EMOTIONS.map((e, i) => ({
      e,
      d: petalPath(i, EMOTIONS.length, this.scores()[e], 20, 20, 18),
    })).filter((p) => p.d !== null),
  );
}
