import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { EMOTIONS, EmotionScores, strongestEmotion } from '../core/models';

/** A small, static radar for list rows. Purely decorative: the row text carries the meaning. */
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
    <polygon [attr.points]="grid()" fill="none" stroke="var(--line)" stroke-width="1" />
    <polygon
      [attr.points]="shape()"
      [attr.fill]="color()"
      fill-opacity="0.35"
      [attr.stroke]="color()"
      stroke-width="1.5"
      stroke-linejoin="round"
    />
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

  protected readonly grid = computed(() => points(EMOTIONS.map(() => 1)));
  protected readonly shape = computed(() =>
    points(EMOTIONS.map((e) => Math.max(this.scores()[e], 0.4) / 10)),
  );
  protected readonly color = computed(() => {
    const e = strongestEmotion(this.scores());
    return e ? `var(--emo-${e})` : 'var(--soft)';
  });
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
