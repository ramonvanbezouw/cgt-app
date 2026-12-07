import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Emotion } from '../core/models';

/**
 * Each emotion has a colour AND a shape, so the meaning never depends on colour alone.
 * ashamed = diamond, afraid = triangle, sad = circle, angry = square, happy = star.
 */
export const EMOTION_SHAPES: Record<Emotion, string> = {
  ashamed: 'M10 1.5 L18.5 10 L10 18.5 L1.5 10 Z',
  afraid: 'M10 2 L18.5 17.5 H1.5 Z',
  sad: 'M18 10 A8 8 0 1 1 2 10 A8 8 0 1 1 18 10 Z',
  angry: 'M3 3 H17 V17 H3 Z',
  happy:
    'M10 1.2 L12.6 7 L18.8 7.4 L14 11.4 L15.5 17.6 L10 14.2 L4.5 17.6 L6 11.4 L1.2 7.4 L7.4 7 Z',
};

@Component({
  selector: 'app-emotion-shape',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<svg
    viewBox="0 0 20 20"
    [attr.width]="size()"
    [attr.height]="size()"
    aria-hidden="true"
    focusable="false"
  >
    <path [attr.d]="d()" [attr.fill]="'var(--emo-' + emotion() + ')'" stroke-linejoin="round" />
  </svg>`,
  styles: `
    :host {
      display: inline-flex;
      vertical-align: middle;
    }
  `,
})
export class EmotionShape {
  readonly emotion = input.required<Emotion>();
  readonly size = input(16);
  protected readonly d = computed(() => EMOTION_SHAPES[this.emotion()]);
}
