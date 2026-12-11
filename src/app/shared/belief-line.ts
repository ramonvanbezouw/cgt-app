import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

const H = 28;
const PAD = 4;
const STEP = 24;

/**
 * Belief in one thought over the steps taken, as a small quiet line beside "Geloof 80% → 30%".
 * Steps are evenly spaced (not time) on a fixed 0-100 scale, so a small change never looks big.
 * No axes, no trend and no verdict: it only shows the ratings the user gave. A single rating is
 * shown as text alone.
 */
@Component({
  selector: 'app-belief-line',
  imports: [TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (values(); as v) {
      @if (v.length > 1) {
        <svg
          [attr.width]="width()"
          [attr.height]="h"
          [attr.viewBox]="'0 0 ' + width() + ' ' + h"
          role="img"
          [attr.aria-label]="'trail.beliefSteps' | transloco: { values: v.join('%, ') + '%' }"
        >
          <line
            [attr.x1]="pad"
            [attr.x2]="width() - pad"
            [attr.y1]="h - pad"
            [attr.y2]="h - pad"
            class="base"
          />
          <polyline [attr.points]="points()" class="path" />
          @for (p of dots(); track $index) {
            <circle [attr.cx]="p.x" [attr.cy]="p.y" [attr.r]="$last ? 3 : 2" class="dot" />
          }
        </svg>
        <span>{{ 'trail.beliefChange' | transloco: { before: v[0], after: v.at(-1) } }}</span>
      } @else {
        <span>{{ 'trail.belief' | transloco: { value: v[0] } }}</span>
      }
    }
  `,
  styles: `
    :host {
      display: flex;
      align-items: center;
      gap: 0.6rem;
      color: var(--soft);
      font-size: 0.9rem;
    }
    svg {
      display: block;
      flex: none;
      overflow: visible;
    }
    .base {
      stroke: var(--line);
    }
    .path {
      fill: none;
      stroke: var(--soft);
      stroke-width: 1.5;
      stroke-linejoin: round;
      stroke-linecap: round;
      opacity: 0.7;
    }
    .dot {
      fill: var(--soft);
    }
  `,
})
export class BeliefLine {
  /** Belief ratings 0-100, in step order. */
  readonly values = input.required<readonly number[]>();
  protected readonly h = H;
  protected readonly pad = PAD;
  protected readonly width = computed(() =>
    Math.min(140, Math.max(56, STEP * (this.values().length - 1) + 2 * PAD)),
  );
  protected readonly dots = computed(() => {
    const v = this.values();
    const span = this.width() - 2 * PAD;
    return v.map((b, i) => ({
      x: PAD + (v.length > 1 ? (span * i) / (v.length - 1) : span / 2),
      y: PAD + (H - 2 * PAD) * (1 - Math.min(100, Math.max(0, b)) / 100),
    }));
  });
  protected readonly points = computed(() =>
    this.dots()
      .map((p) => `${p.x},${p.y}`)
      .join(' '),
  );
}
