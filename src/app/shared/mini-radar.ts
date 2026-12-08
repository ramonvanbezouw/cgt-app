import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { EMOTIONS, EmotionScores } from '../core/models';
import { radarSlices } from './radar-geometry';

/**
 * A small, static radar for list rows, with one coloured slice per feeling like the big one.
 * Purely decorative: the row text carries the meaning.
 */
@Component({
  selector: 'app-mini-radar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<svg
    viewBox="0 0 40 40"
    [attr.width]="size()"
    [attr.height]="size()"
    aria-hidden="true"
    focusable="false"
  >
    <polygon [attr.points]="grid" fill="none" stroke="var(--line)" stroke-width="1" />
    @for (s of slices(); track s.emotion) {
      <path [attr.d]="s.d" [attr.fill]="'var(--emo-' + s.emotion + ')'" fill-opacity="0.75" />
    }
  </svg>`,
  styles: `
    :host {
      display: inline-flex;
      flex: none;
    }
  `,
})
export class MiniRadar {
  readonly scores = input.required<EmotionScores>();
  readonly size = input(40);

  protected readonly grid = points(EMOTIONS.map(() => 1));
  protected readonly slices = computed(() =>
    radarSlices(EMOTIONS.map((e) => this.scores()[e] / 10))
      .map((s, i) => ({
        emotion: EMOTIONS[i],
        value: this.scores()[EMOTIONS[i]],
        d:
          'M' +
          s.fill
            .map(([x, y]) => `${(20 + 17 * x).toFixed(1)} ${(20 - 17 * y).toFixed(1)}`)
            .join(' L') +
          ' Z',
      }))
      .filter((s) => s.value > 0),
  );
}

export function points(values: number[]): string {
  const n = values.length;
  return values
    .map((v, i) => {
      const a = (i / n) * Math.PI * 2;
      return `${(20 + 17 * v * Math.sin(a)).toFixed(1)},${(20 - 17 * v * Math.cos(a)).toFixed(1)}`;
    })
    .join(' ');
}
