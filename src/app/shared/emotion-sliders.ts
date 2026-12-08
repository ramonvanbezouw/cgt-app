import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { EMOTIONS, Emotion, EmotionScores } from '../core/models';
import { EmotionShape } from './emotion-shape';

/** The 5 B's as sliders, 0-10. Optionally shows an earlier score beside each one. */
@Component({
  selector: 'app-emotion-sliders',
  imports: [TranslocoPipe, EmotionShape],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="stack">
      @for (e of emotions; track e) {
        <label class="field feeling">
          <span class="label">
            <app-emotion-shape [emotion]="e" [size]="18" />
            {{ 'emotions.' + e | transloco }}
            @if (before(); as b) {
              <span class="muted small"
                >({{ 'challenge.steps.rerate.before' | transloco: { value: b[e] } }})</span
              >
            }
            <span class="val" aria-hidden="true">{{ scores()[e] }}</span>
          </span>
          <input
            type="range"
            min="0"
            max="10"
            step="1"
            [value]="scores()[e]"
            [disabled]="locked()"
            [style.accent-color]="'var(--emo-' + e + ')'"
            (input)="set(e, +$any($event.target).value)"
          />
        </label>
      }
    </div>
  `,
  styles: `
    .label {
      display: flex !important;
      align-items: center;
      gap: 0.5rem;
    }
    .val {
      margin-left: auto;
      font-weight: 700;
    }
  `,
})
export class EmotionSliders {
  readonly scores = model.required<EmotionScores>();
  readonly before = input<EmotionScores | null>(null);
  readonly locked = input(false);
  protected readonly emotions = EMOTIONS;

  protected set(e: Emotion, v: number): void {
    this.scores.update((s) => ({ ...s, [e]: v }));
  }
}
