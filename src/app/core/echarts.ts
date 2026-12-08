// Tree-shaken ECharts: only the line chart, its components and the SVG renderer are bundled.
// The feelings radar is drawn as plain SVG (shared/radar-chart.ts) so each feeling gets its own slice.
import * as echartsCore from 'echarts/core';
import { LineChart } from 'echarts/charts';
import { GridComponent, LegendComponent } from 'echarts/components';
import { SVGRenderer } from 'echarts/renderers';

echartsCore.use([LineChart, GridComponent, LegendComponent, SVGRenderer]);

export const echarts = echartsCore;
