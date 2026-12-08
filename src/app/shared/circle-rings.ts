import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { CircleItem, Ring } from '../core/models';

interface Dot {
  x: number;
  y: number;
  fill: string;
}

/** Arc (degrees, 90 = straight down) per ring, kept clear of the labels at the top. */
const ARCS: Record<Ring, [number, number]> = {
  control: [0, 180],
  influence: [-30, 210],
  none: [-40, 220],
};
const FILL: Record<Ring, string> = {
  control: 'var(--ring-control-ink)',
  influence: 'var(--ring-influence-dot)',
  none: 'var(--ring-none-dot)',
};

export function countByRing(items: CircleItem[]): Record<Ring, number> {
  const out: Record<Ring, number> = { control: 0, influence: 0, none: 0 };
  for (const i of items) out[i.ring]++;
  return out;
}

/** The three rings, with one dot per item. The text of the items is listed below it, not in it. */
@Component({
  selector: 'app-circle-rings',
  imports: [TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg
      viewBox="0 0 100 100"
      [attr.width]="size()"
      [attr.height]="size()"
      role="img"
      [attr.aria-label]="'circle.counts' | transloco: counts()"
    >
      <circle cx="50" cy="50" r="47" fill="var(--ring-none)" />
      <circle cx="50" cy="50" r="32" fill="var(--ring-influence)" />
      <circle cx="50" cy="50" r="17" fill="var(--ring-control)" />
      @for (d of dots(); track $index) {
        <circle [attr.cx]="d.x" [attr.cy]="d.y" r="2.2" [attr.fill]="d.fill" />
      }
      @if (labels()) {
        <text x="50" y="41.5" class="lbl" fill="var(--ring-control-ink)">
          {{ 'circle.rings.control.name' | transloco }}
        </text>
        <text x="50" y="24.5" class="lbl" fill="var(--ring-influence-ink)">
          {{ 'circle.rings.influence.name' | transloco }}
        </text>
        <text x="50" y="9.8" class="lbl" fill="var(--ring-none-ink)">
          {{ 'circle.rings.none.name' | transloco }}
        </text>
      }
    </svg>
  `,
  styles: `
    :host {
      display: flex;
      justify-content: center;
    }
    svg {
      display: block;
      max-width: 100%;
      height: auto;
    }
    .lbl {
      font:
        700 4.3px Nunito,
        system-ui,
        sans-serif;
      text-anchor: middle;
    }
  `,
})
export class CircleRings {
  readonly items = input.required<CircleItem[]>();
  readonly size = input(260);
  readonly labels = input(true);

  protected readonly counts = computed(() => countByRing(this.items()));

  protected readonly dots = computed<Dot[]>(() => {
    const radius: Record<Ring, number> = { control: 8.5, influence: 24.5, none: 39.5 };
    const out: Dot[] = [];
    for (const ring of ['control', 'influence', 'none'] as Ring[]) {
      const inRing = this.items().filter((i) => i.ring === ring);
      // Many items: use a second, slightly smaller track so dots don't pile up.
      const perTrack = ring === 'control' ? 6 : 12;
      inRing.forEach((_, i) => {
        const track = Math.floor(i / perTrack);
        const n = Math.min(perTrack, inRing.length - track * perTrack);
        const [a0, a1] = ARCS[ring];
        const a = ((a0 + ((a1 - a0) * ((i % perTrack) + 0.5)) / n) * Math.PI) / 180;
        const r = radius[ring] - track * (ring === 'control' ? 5 : 4.5);
        out.push({
          x: +(50 + r * Math.cos(a)).toFixed(2),
          y: +(50 + r * Math.sin(a)).toFixed(2),
          fill: FILL[ring],
        });
      });
    }
    return out;
  });
}

/** A small decorative version for lists. */
@Component({
  selector: 'app-mini-rings',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<svg
    viewBox="0 0 100 100"
    [attr.width]="size()"
    [attr.height]="size()"
    aria-hidden="true"
    focusable="false"
  >
    <circle cx="50" cy="50" r="47" fill="var(--ring-none)" />
    <circle cx="50" cy="50" r="32" fill="var(--ring-influence)" />
    <circle cx="50" cy="50" r="17" fill="var(--ring-control)" />
  </svg>`,
  styles: `
    :host {
      display: inline-flex;
      flex: none;
    }
  `,
})
export class MiniRings {
  readonly size = input(44);
}
