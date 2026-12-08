import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  computed,
  inject,
  input,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import type { EChartsCoreOption } from 'echarts/core';
import { NgxEchartsDirective } from 'ngx-echarts';
import { MoodDay } from '../core/models';
import { SettingsService } from '../core/settings.service';
import { localDayKey } from '../features/dates';

/** Shapes for the optional area lines, so they differ by more than colour. */
const AREA_SYMBOLS = ['triangle', 'diamond', 'rect', 'emptyCircle', 'emptyTriangle', 'emptyRect'];

/**
 * Mood per day as a line: one dot per scored day, gaps where nothing was scored.
 * Deliberately no average or trend line; the user reads the picture themselves.
 */
@Component({
  selector: 'app-mood-chart',
  imports: [NgxEchartsDirective, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div echarts [options]="options()" class="chart" aria-hidden="true"></div>
    <ul class="visually-hidden">
      @for (d of scored(); track d.date) {
        <li>{{ d.label }}: {{ 'mood.scoreOf' | transloco: { score: d.score } }}</li>
      } @empty {
        <li>{{ 'mood.noScores' | transloco }}</li>
      }
    </ul>
  `,
  styles: `
    .chart {
      width: 100%;
      height: 220px;
    }
  `,
})
export class MoodChart {
  private readonly doc = inject(DOCUMENT);
  private readonly settings = inject(SettingsService);
  private readonly i18n = inject(TranslocoService);
  private readonly lang = toSignal(this.i18n.langChanges$);

  readonly moods = input.required<MoodDay[]>();
  readonly from = input.required<Date>();
  /** Area lines to draw next to the overall score. */
  readonly areas = input<string[]>([]);

  private readonly days = computed(() => {
    const out: string[] = [];
    const d = new Date(this.from());
    const end = localDayKey(new Date());
    for (let k = localDayKey(d); k <= end; d.setDate(d.getDate() + 1), k = localDayKey(d))
      out.push(k);
    return out;
  });

  protected readonly scored = computed(() => {
    const fmt = new Intl.DateTimeFormat(this.settings.language(), {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    });
    const days = new Set(this.days());
    return this.moods()
      .filter((m) => days.has(m.date))
      .map((m) => ({
        date: m.date,
        score: m.score,
        label: fmt.format(new Date(m.date + 'T12:00')),
      }));
  });

  protected readonly options = computed<EChartsCoreOption>(() => {
    this.settings.effectiveTheme();
    this.lang();
    const css = getComputedStyle(this.doc.documentElement);
    const v = (name: string) => css.getPropertyValue(name).trim();
    const byDate = new Map(this.moods().map((m) => [m.date, m]));
    const days = this.days();
    const fmt = new Intl.DateTimeFormat(this.settings.language(), {
      day: 'numeric',
      month: 'short',
    });
    const font = { fontFamily: 'Nunito', color: v('--soft'), fontSize: 12 };
    return {
      animation: false,
      grid: { left: 28, right: 12, top: 12, bottom: this.areas().length ? 56 : 28 },
      legend: {
        show: this.areas().length > 0,
        bottom: 0,
        textStyle: { fontFamily: 'Nunito', color: v('--ink'), fontSize: 12 },
        data: [
          { name: this.i18n.translate('mood.overall'), icon: 'circle' },
          ...this.areas().map((a, i) => ({ name: a, icon: AREA_SYMBOLS[i % AREA_SYMBOLS.length] })),
        ],
      },
      xAxis: {
        type: 'category',
        data: days.map((d) => fmt.format(new Date(d + 'T12:00'))),
        boundaryGap: false,
        axisLine: { lineStyle: { color: v('--line') } },
        axisTick: { show: false },
        axisLabel: { ...font, hideOverlap: true },
      },
      yAxis: {
        type: 'value',
        min: 0,
        max: 10,
        interval: 5,
        splitLine: { lineStyle: { color: v('--line') } },
        axisLabel: font,
      },
      series: [
        ...this.areas().map((area, i) => ({
          type: 'line',
          name: area,
          silent: true,
          connectNulls: false,
          symbol: AREA_SYMBOLS[i % AREA_SYMBOLS.length],
          symbolSize: 7,
          lineStyle: { color: v('--soft'), width: 1.5, type: 'dashed' as const },
          itemStyle: { color: v('--soft') },
          data: days.map((d) => byDate.get(d)?.areas[area] ?? null),
        })),
        {
          type: 'line',
          name: this.i18n.translate('mood.overall'),
          silent: true,
          connectNulls: false,
          symbol: 'circle',
          symbolSize: 8,
          lineStyle: { color: v('--acc'), width: 2.5 },
          itemStyle: { color: v('--acc') },
          data: days.map((d) => byDate.get(d)?.score ?? null),
        },
      ],
    };
  });
}
