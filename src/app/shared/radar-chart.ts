import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { EMOTIONS, Emotion, EmotionScores } from '../core/models';
import { EMOTION_SHAPES } from './emotion-shape';
import { RADAR_ZERO, radarSlices, scoreRadius } from './radar-geometry';

const CX = 160;
const CY = 125;
const R = 82;
const MARK = 11;

interface Label {
  e: Emotion;
  x: number;
  y: number;
  anchor: 'start' | 'middle' | 'end';
  baseline: 'auto' | 'middle' | 'hanging';
}

/**
 * The 5 B's as a radar chart: a quick, recognisable picture of one record's feelings.
 * Each feeling gets its own slice of the shape, in its own colour, with its own marker
 * shape at the point, so no single colour stands for the whole record.
 */
@Component({
  selector: 'app-radar-chart',
  imports: [TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg class="chart" viewBox="0 0 320 245" aria-hidden="true" focusable="false">
      @for (g of grid; track $index) {
        <polygon [attr.points]="g" class="grid" />
      }
      @for (a of axes; track $index) {
        <line
          [attr.x1]="a[0][0]"
          [attr.y1]="a[0][1]"
          [attr.x2]="a[1][0]"
          [attr.y2]="a[1][1]"
          class="grid"
        />
      }
      @if (beforeShape(); as b) {
        <polygon [attr.points]="b" class="before" />
      }
      @for (s of slices(); track s.emotion) {
        <path
          [attr.d]="s.fill"
          [attr.fill]="s.value > 0 ? 'var(--emo-' + s.emotion + ')' : null"
          class="slice"
          [class.empty]="s.value === 0"
        />
      }
      <polygon [attr.points]="zeroRing" class="zero" />
      @for (s of marked(); track s.emotion) {
        <path
          [attr.d]="shapes[s.emotion]"
          [attr.transform]="markTransform(s.point)"
          [attr.fill]="'var(--emo-' + s.emotion + ')'"
          class="mark"
        />
      }
      @for (l of labels; track l.e) {
        <text
          [attr.x]="l.x"
          [attr.y]="l.y"
          [attr.text-anchor]="l.anchor"
          [attr.dominant-baseline]="l.baseline"
        >
          {{ 'emotions.' + l.e | transloco }}
        </text>
      }
    </svg>
    @if (before()) {
      <p class="legend small muted" aria-hidden="true">
        <span class="dash"></span>{{ 'challenge.summary.before' | transloco }}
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
      max-height: 260px;
    }
    .grid {
      fill: none;
      stroke: var(--line);
      stroke-width: 1;
    }
    .zero {
      fill: none;
      stroke: var(--soft);
      stroke-opacity: 0.8;
      stroke-width: 1;
      stroke-dasharray: 2 3;
    }
    .before {
      fill: none;
      stroke: var(--soft);
      stroke-width: 2;
      stroke-dasharray: 5 4;
      stroke-linejoin: round;
    }
    .slice {
      fill-opacity: 0.5;
    }
    /* A feeling scored 0 keeps its place in the shape, in a neutral tone. */
    .slice.empty {
      fill: var(--soft);
      fill-opacity: 0.12;
    }
    .mark {
      stroke: var(--card, var(--bg));
      stroke-width: 2;
      paint-order: stroke;
      stroke-linejoin: round;
    }
    text {
      fill: var(--ink);
      font-family: Nunito, sans-serif;
      font-size: 13px;
      font-weight: 600;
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
      width: 1.5rem;
      border-top: 2px dashed var(--soft);
    }
    .legend .solid {
      border-top: none;
      height: 0.7rem;
      width: 1.4rem;
      border-radius: 2px;
      opacity: 0.6;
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
export class RadarChart {
  readonly scores = input.required<EmotionScores>();
  /** Optional earlier scores, drawn as a dashed outline behind the current ones. */
  readonly before = input<EmotionScores | null>(null);

  protected readonly emotions = EMOTIONS;
  protected readonly shapes = EMOTION_SHAPES;
  protected readonly cx = CX;
  protected readonly cy = CY;

  /** Gridlines at 5 (half-way) and 10 (the edge), on the same scale as the scores. */
  protected readonly grid = [5, 10].map((v) => ring(R * scoreRadius(v)));
  /** The dashed inner ring where a score of 0 sits. */
  protected readonly zeroRing = ring(R * RADAR_ZERO);
  /** Axes run from the zero ring to the edge. */
  protected readonly axes = EMOTIONS.map((_, i) => [at(i, R * RADAR_ZERO), at(i, R)]);
  protected readonly labels: Label[] = EMOTIONS.map((e, i) => {
    const a = angle(i);
    const [x, y] = at(i, R + 14);
    const s = Math.sin(a);
    const c = Math.cos(a);
    return {
      e,
      x,
      y,
      anchor: Math.abs(s) < 0.3 ? 'middle' : s > 0 ? 'start' : 'end',
      baseline: c > 0.3 ? 'auto' : c < -0.3 ? 'hanging' : 'middle',
    };
  });

  protected readonly slices = computed(() =>
    radarSlices(EMOTIONS.map((e) => scoreRadius(this.scores()[e]))).map((s, i) => ({
      ...s,
      emotion: EMOTIONS[i],
      value: this.scores()[EMOTIONS[i]],
      fill: path(s.fill),
    })),
  );

  /** Markers only for scored feelings; a 0 sits on the dashed zero ring, which says it already. */
  protected readonly marked = computed(() => this.slices().filter((s) => s.value > 0));

  protected readonly beforeShape = computed(() => {
    const b = this.before();
    return b ? EMOTIONS.map((e, i) => at(i, R * scoreRadius(b[e])).join(',')).join(' ') : null;
  });

  protected markTransform(p: [number, number]): string {
    const [x, y] = toSvg(p);
    return `translate(${(x - MARK / 2).toFixed(1)} ${(y - MARK / 2).toFixed(1)}) scale(${MARK / 20})`;
  }
}

function angle(i: number): number {
  return (i / EMOTIONS.length) * Math.PI * 2;
}

function ring(r: number): string {
  return EMOTIONS.map((_, i) => at(i, r).join(',')).join(' ');
}

function at(i: number, r: number): [number, number] {
  const a = angle(i);
  return [+(CX + r * Math.sin(a)).toFixed(1), +(CY - r * Math.cos(a)).toFixed(1)];
}

/** Unit-circle point (x right, y up) to SVG coordinates. */
function toSvg([x, y]: [number, number]): [number, number] {
  return [+(CX + R * x).toFixed(1), +(CY - R * y).toFixed(1)];
}

function path(pts: [number, number][], close = true): string {
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${toSvg(p).join(' ')}`).join(' ');
  return close ? `${d} Z` : d;
}
