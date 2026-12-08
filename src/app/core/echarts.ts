// Tree-shaken ECharts: only the radar and line charts, their components and the SVG renderer are bundled.
import * as echartsCore from 'echarts/core';
import { LineChart, RadarChart } from 'echarts/charts';
import { GridComponent, LegendComponent, RadarComponent } from 'echarts/components';
import { SVGRenderer } from 'echarts/renderers';

echartsCore.use([RadarChart, RadarComponent, LineChart, GridComponent, LegendComponent, SVGRenderer]);

export const echarts = echartsCore;
