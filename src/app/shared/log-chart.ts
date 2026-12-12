import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { LogRating } from '../core/models';

const W = 300;
const H = 120;
const L = 8;
const R = 36;
const T = 8;
const B = 8;

/**
 * Belief in the old and the new belief over time: two quiet lines, spaced by the real time
 * between ratings, so a long pause looks like one. Old is grey, new is the accent colour; the
 * legend under it names both, so colour is never the only cue.
 */
@Component({
  selector: 'app-log-chart',
  imports: [TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg
      [attr.viewBox]="'0 0 ' + w + ' ' + h"
      role="img"
      [attr.aria-label]="
        'log.chart.label'
          | transloco
            : {
                oldFirst: first().old,
                oldLast: last().old,
                newFirst: first().new,
                newLast: last().new,
              }
      "
    >
      @for (g of grid; track g) {
        <line [attr.x1]="l" [attr.x2]="w - r" [attr.y1]="y(g)" [attr.y2]="y(g)" class="grid" />
        <text [attr.x]="w - r + 6" [attr.y]="y(g) + 4" class="tick">{{ g }}%</text>
      }
      <polyline [attr.points]="line('old')" class="old" />
      <polyline [attr.points]="line('new')" class="new" />
      @for (p of points(); track $index) {
        <rect [attr.x]="p.x - 3" [attr.y]="p.old - 3" width="6" height="6" class="old-dot" />
        <circle [attr.cx]="p.x" [attr.cy]="p.new" r="3.5" class="new-dot" />
      }
    </svg>
    <p class="legend" aria-hidden="true">
      <span><i class="old-mark"></i>{{ 'log.chart.old' | transloco }} {{ last().old }}%</span>
      <span><i class="new-mark"></i>{{ 'log.chart.new' | transloco }} {{ last().new }}%</span>
    </p>
  `,
  styles: `
    :host {
      display: block;
    }
    svg {
      display: block;
      width: 100%;
      height: auto;
      overflow: visible;
    }
    .grid {
      stroke: var(--line);
      stroke-width: 1;
    }
    .tick {
      fill: var(--soft);
      font-size: 10px;
    }
    polyline {
      fill: none;
      stroke-width: 2;
      stroke-linejoin: round;
      stroke-linecap: round;
    }
    .old {
      stroke: var(--soft);
    }
    .new {
      stroke: var(--acc);
    }
    .old-dot {
      fill: var(--soft);
    }
    .new-dot {
      fill: var(--acc);
    }
    .legend {
      display: flex;
      gap: 1.25rem;
      margin: 0.4rem 0 0;
      color: var(--soft);
      font-size: 0.85rem;
    }
    .legend span {
      display: inline-flex;
      align-items: center;
      gap: 0.4rem;
    }
    .legend i {
      display: inline-block;
      width: 8px;
      height: 8px;
    }
    .old-mark {
      background: var(--soft);
    }
    .new-mark {
      background: var(--acc);
      border-radius: 50%;
    }
  `,
})
export class LogChart {
  /** Oldest first. */
  readonly ratings = input.required<readonly LogRating[]>();
  protected readonly w = W;
  protected readonly h = H;
  protected readonly l = L;
  protected readonly r = R;
  protected readonly grid = [0, 50, 100];
  protected readonly first = computed(() => this.ratings()[0]);
  protected readonly last = computed(() => this.ratings().at(-1)!);

  protected y(v: number): number {
    return T + (H - T - B) * (1 - Math.min(100, Math.max(0, v)) / 100);
  }

  protected readonly points = computed(() => {
    const rs = this.ratings();
    const times = rs.map((x) => Date.parse(x.at));
    const t0 = times[0];
    const span = times.at(-1)! - t0;
    const width = W - L - R;
    return rs.map((x, i) => ({
      x: L + (span > 0 ? (width * (times[i] - t0)) / span : width / 2),
      old: this.y(x.old),
      new: this.y(x.new),
    }));
  });

  protected line(which: 'old' | 'new'): string {
    return this.points()
      .map((p) => `${p.x.toFixed(1)},${p[which].toFixed(1)}`)
      .join(' ');
  }
}
