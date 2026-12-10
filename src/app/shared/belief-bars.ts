import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

/** Belief in the old thought before and after, and belief in the helpful thought, as simple bars. */
@Component({
  selector: 'app-belief-bars',
  imports: [TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dl class="bars">
      <dt>{{ label() | transloco }}</dt>
      <dd>
        <span class="lbl">{{ 'challenge.summary.before' | transloco }}</span>
        <span class="track"><span class="bar before" [style.width.%]="before()"></span></span>
        <span class="num">{{ before() }}%</span>
      </dd>
      <dd>
        <span class="lbl">{{ 'challenge.summary.after' | transloco }}</span>
        <span class="track"><span class="bar" [style.width.%]="after()"></span></span>
        <span class="num">{{ after() }}%</span>
      </dd>
      @if (helpful() !== null) {
        <dt>{{ 'challenge.summary.helpfulThought' | transloco }}</dt>
        <dd>
          <span class="lbl">{{ 'challenge.summary.after' | transloco }}</span>
          <span class="track"><span class="bar helpful" [style.width.%]="helpful()"></span></span>
          <span class="num">{{ helpful() }}%</span>
        </dd>
      }
    </dl>
  `,
  styles: `
    .bars {
      margin: 0;
    }
    dt {
      font-weight: 600;
      margin-top: 0.6rem;
    }
    dd {
      display: grid;
      grid-template-columns: 3.5rem 1fr 3rem;
      align-items: center;
      gap: 0.5rem;
      margin: 0.25rem 0 0;
    }
    .lbl {
      font-size: 0.85rem;
      color: var(--soft);
    }
    .track {
      height: 0.75rem;
      background: var(--track);
      border-radius: 999px;
      overflow: hidden;
    }
    .bar {
      display: block;
      height: 100%;
      background: var(--soft);
      border-radius: 999px;
    }
    .bar.before {
      background: repeating-linear-gradient(45deg, var(--soft) 0 4px, transparent 4px 7px);
    }
    .bar.helpful {
      background: var(--acc);
    }
    .num {
      text-align: right;
      font-weight: 700;
      font-size: 0.9rem;
    }
  `,
})
export class BeliefBars {
  readonly before = input.required<number>();
  readonly label = input('challenge.summary.oldThought');
  readonly after = input.required<number>();
  /** Belief in the helpful thought; left out for an experiment, which has none. */
  readonly helpful = input<number | null>(null);
}
