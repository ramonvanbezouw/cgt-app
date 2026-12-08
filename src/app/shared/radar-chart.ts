import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  computed,
  inject,
  input,
} from '@angular/core';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { toSignal } from '@angular/core/rxjs-interop';
import { NgxEchartsDirective } from 'ngx-echarts';
import type { EChartsCoreOption } from 'echarts/core';
import { EMOTIONS, EmotionScores, strongestEmotion } from '../core/models';
import { SettingsService } from '../core/settings.service';

/** The 5 B's as a radar chart: a quick, recognisable picture of one record's feelings. */
@Component({
  selector: 'app-radar-chart',
  imports: [NgxEchartsDirective, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div echarts [options]="options()" class="chart" aria-hidden="true"></div>
    <ul class="visually-hidden">
      @for (e of emotions; track e) {
        <li>{{ 'emotions.' + e | transloco }}: {{ scores()[e] }}/10</li>
      }
    </ul>
  `,
  styles: `
    .chart {
      width: 100%;
      height: 260px;
    }
  `,
})
export class RadarChart {
  private readonly doc = inject(DOCUMENT);
  private readonly settings = inject(SettingsService);
  private readonly i18n = inject(TranslocoService);
  private readonly lang = toSignal(this.i18n.langChanges$);

  readonly scores = input.required<EmotionScores>();
  protected readonly emotions = EMOTIONS;

  /** ECharts lays out radar axes counter-clockwise; this order shows EMOTIONS clockwise from the top. */
  private readonly axisOrder = [EMOTIONS[0], ...EMOTIONS.slice(1).reverse()];

  protected readonly options = computed<EChartsCoreOption>(() => {
    this.settings.effectiveTheme();
    this.lang();
    const css = getComputedStyle(this.doc.documentElement);
    const v = (name: string) => css.getPropertyValue(name).trim();
    const strongest = strongestEmotion(this.scores());
    const color = strongest ? v(`--emo-${strongest}`) : v('--soft');
    return {
      animation: !this.doc.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
      radar: {
        indicator: this.axisOrder.map((e) => ({
          name: this.i18n.translate(`emotions.${e}`),
          max: 10,
        })),
        startAngle: 90,
        radius: '62%',
        splitNumber: 5,
        axisName: { color: v('--ink'), fontFamily: 'Nunito', fontSize: 13, fontWeight: 600 },
        splitLine: { lineStyle: { color: v('--line') } },
        splitArea: { show: false },
        axisLine: { lineStyle: { color: v('--line') } },
      },
      series: [
        {
          type: 'radar',
          silent: true,
          symbolSize: 5,
          data: [{ value: this.axisOrder.map((e) => this.scores()[e]) }],
          lineStyle: { color, width: 2 },
          itemStyle: { color },
          areaStyle: { color, opacity: 0.3 },
        },
      ],
    };
  });
}
