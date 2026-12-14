import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { EMOTIONS, Emotion, EmotionScores } from '../core/models';
import { petalAngle, petalPath, petalReach, polar } from './petal-geometry';

const CX = 160;
const CY = 132;
const R = 80;
/** Distance between the name and score lines of a label. */
const LINE = 15;
const N = EMOTIONS.length;
/** Width of one digit of a score (Nunito figures are 0.6em at 12px). */
const DIGIT = 7.2;
/** Lucide arrow-right (24 box, 14 wide) drawn 8 wide, with this much space on each side. */
const ARROW_SCALE = 8 / 14;
const ARROW_W = 8;
const ARROW_GAP = 5;
/** Arrow centre relative to the score line's middle: optically centred on the figures. */
const ARROW_DY = -0.94;

interface Label {
  e: Emotion;
  x: number;
  y: number;
  anchor: 'start' | 'middle' | 'end';
}

/**
 * The 5 B's as a petal (rose) chart: one leaf-shaped petal per feeling, its area in proportion to
 * its score. Petals stand apart, so no shape suggests that neighbouring feelings belong together.
 * Each feeling has its own colour and a fixed position with its name beside it; a 0 has no
 * petal and its label says 0. With earlier scores, those are drawn as faint petals behind the
 * current ones, with their thin outline on top, so a change shows as the strong petal growing
 * past or falling short of the faint one. Where a feeling grew, the earlier outline lies inside
 * the current petal and is drawn in the card colour so it stays visible. Fills are solid, so the
 * grid rings never show through a petal.
 */
@Component({
  selector: 'app-petal-chart',
  imports: [TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg class="chart" viewBox="0 0 320 270" aria-hidden="true" focusable="false">
      @for (g of grid; track $index) {
        <circle [attr.cx]="cx" [attr.cy]="cy" [attr.r]="g" class="grid" />
      }
      <!-- Solid fills (colours pre-mixed with the card) so the grid rings never show through.
           Earlier fills first, current fills over them, then the earlier outlines on top. -->
      @for (p of petals(); track p.e) {
        @if (p.before) {
          <path [attr.d]="p.before" [style.fill]="mix(p.e, 25)" class="before" />
        }
      }
      @for (p of petals(); track p.e) {
        @if (p.now) {
          <path
            [attr.d]="p.now"
            [style.fill]="mix(p.e, 85)"
            class="now"
            [style.stroke]="line(p.e)"
          />
        }
      }
      @for (p of petals(); track p.e) {
        @if (p.before) {
          <path [attr.d]="p.before" class="outline" [class.grown]="p.grown" />
        }
      }
      @for (l of labels; track l.e) {
        <text
          [attr.x]="l.x"
          [attr.y]="l.y"
          [attr.text-anchor]="l.anchor"
          dominant-baseline="middle"
        >
          {{ 'emotions.' + l.e | transloco }}
        </text>
        @if (before(); as b) {
          @let row = scoreRow(l, b[l.e], scores()[l.e]);
          <text
            [attr.x]="row.x"
            [attr.y]="l.y + LINE"
            text-anchor="start"
            dominant-baseline="middle"
            class="score"
          >
            <tspan>{{ b[l.e] }}</tspan>
            <tspan [attr.x]="row.afterX" class="current">{{ scores()[l.e] }}</tspan>
          </text>
          <g class="arrow" [attr.transform]="row.arrow">
            <path d="M5 12h14" />
            <path d="m12 5 7 7-7 7" />
          </g>
        } @else {
          <text
            [attr.x]="l.x"
            [attr.y]="l.y + LINE"
            [attr.text-anchor]="l.anchor"
            dominant-baseline="middle"
            class="score"
          >
            {{ scores()[l.e] }}
          </text>
        }
      }
    </svg>
    @if (before()) {
      <p class="legend small muted" aria-hidden="true">
        <span class="faint"></span>{{ 'challenge.summary.before' | transloco }}
        <span class="solid"></span>{{ 'challenge.summary.after' | transloco }}
      </p>
    }
    <ul class="visually-hidden">
      @for (e of emotions; track e) {
        <li>
          {{ 'emotions.' + e | transloco }}:
          @if (before(); as b) {
            {{ 'challenge.summary.before' | transloco }} {{ b[e] }}/10,
            {{ 'challenge.summary.after' | transloco }}
          }
          {{ scores()[e] }}/10
        </li>
      }
    </ul>
  `,
  styles: `
    :host {
      display: block;
    }
    .chart {
      display: block;
      width: 100%;
      max-height: 290px;
    }
    .grid {
      fill: none;
      stroke: var(--line);
      stroke-width: 1;
    }
    .now {
      stroke-width: 0.8;
      stroke-linejoin: round;
    }
    .outline {
      fill: none;
      stroke: var(--soft);
      stroke-opacity: 0.6;
      stroke-width: 0.8;
      stroke-linejoin: round;
    }
    /* A feeling that grew hides its earlier petal inside the current one, where a faint fill and
       grey line vanish against the petal's own colour. Cut the earlier shape out with a line in the
       card colour instead, like the gaps between petals. */
    .outline.grown {
      stroke: var(--card);
      stroke-opacity: 1;
      stroke-width: 0.8;
    }
    text {
      fill: var(--ink);
      font-family: Nunito, sans-serif;
      font-size: 13px;
      font-weight: 600;
    }
    .score {
      fill: var(--soft);
      font-weight: 700;
      font-size: 12px;
      font-variant-numeric: tabular-nums;
    }
    .score .current {
      fill: var(--ink);
    }
    .arrow {
      fill: none;
      stroke: var(--soft);
      stroke-width: 2.19; /* 1.25 after the arrow is scaled down */
      stroke-linecap: round;
      stroke-linejoin: round;
    }
    .legend {
      display: flex;
      justify-content: center;
      align-items: center;
      gap: 0.4rem;
      margin: 0;
    }
    .legend span {
      display: inline-block;
      width: 1.2rem;
      height: 0.7rem;
      border-radius: 2px;
    }
    .legend .faint {
      background: color-mix(in srgb, var(--emo-afraid) 25%, transparent);
      box-shadow: inset 0 0 0 0.8px color-mix(in srgb, var(--soft) 60%, transparent);
    }
    .legend .solid {
      opacity: 0.85;
      background: linear-gradient(
        90deg,
        var(--emo-ashamed) 20%,
        var(--emo-afraid) 20% 40%,
        var(--emo-sad) 40% 60%,
        var(--emo-angry) 60% 80%,
        var(--emo-happy) 80%
      );
      margin-left: 0.75rem;
    }
  `,
})
export class PetalChart {
  readonly scores = input.required<EmotionScores>();
  /** Optional earlier scores, drawn as faint outlined petals on top of the current ones. */
  readonly before = input<EmotionScores | null>(null);

  protected readonly emotions = EMOTIONS;
  protected readonly cx = CX;
  protected readonly cy = CY;
  protected readonly LINE = LINE;

  /** Faint circles where the tips of a 5 and a 10 reach (area scale, so 5 is not halfway). */
  protected readonly grid = [R * petalReach(5), R * petalReach(10)];

  protected readonly labels: Label[] = EMOTIONS.map((e, i) => {
    const a = petalAngle(i, N);
    const [x, y0] = svg(polar(R + 20, a));
    const s = Math.sin(a);
    const c = Math.cos(a);
    return {
      e,
      x,
      // y of the name line; the score sits one line below. Grow away from the circle.
      y: c > 0.3 ? y0 - LINE : c < -0.3 ? y0 + 4 : y0 - LINE / 2,
      anchor: Math.abs(s) < 0.3 ? 'middle' : s > 0 ? 'start' : 'end',
    };
  });

  /** Places "5 → 7" as one group at the label's anchor, with a drawn arrow between the numbers. */
  protected scoreRow(l: Label, before: number, after: number) {
    const wb = String(before).length * DIGIT;
    const width = wb + 2 * ARROW_GAP + ARROW_W + String(after).length * DIGIT;
    const x = l.anchor === 'middle' ? l.x - width / 2 : l.anchor === 'end' ? l.x - width : l.x;
    const cx = x + wb + ARROW_GAP + ARROW_W / 2;
    const cy = l.y + LINE + ARROW_DY;
    return {
      x: +x.toFixed(1),
      afterX: +(x + wb + 2 * ARROW_GAP + ARROW_W).toFixed(1),
      arrow: `translate(${cx.toFixed(1)} ${cy.toFixed(1)}) scale(${ARROW_SCALE.toFixed(3)}) translate(-12 -12)`,
    };
  }

  /** An emotion colour at a strength, mixed with the card colour into a solid fill. */
  protected mix(e: Emotion, percent: number): string {
    return `color-mix(in srgb, var(--emo-${e}) ${percent}%, var(--card))`;
  }

  /** Outline of a current petal: its own colour, pulled toward the ink so the edge stays defined. */
  protected line(e: Emotion): string {
    return `color-mix(in srgb, var(--emo-${e}) 70%, var(--ink))`;
  }

  protected readonly petals = computed(() => {
    const b = this.before();
    return EMOTIONS.map((e, i) => ({
      e,
      now: petalPath(i, N, this.scores()[e], CX, CY, R),
      before: b ? petalPath(i, N, b[e], CX, CY, R) : null,
      grown: !!b && this.scores()[e] > b[e],
    }));
  });
}

function svg([x, y]: [number, number]): [number, number] {
  return [+(CX + x).toFixed(1), +(CY - y).toFixed(1)];
}
