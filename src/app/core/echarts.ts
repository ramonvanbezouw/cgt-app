// Tree-shaken ECharts: only the radar chart, its components and the SVG renderer are bundled.
import * as echartsCore from 'echarts/core';
import { RadarChart } from 'echarts/charts';
import { RadarComponent } from 'echarts/components';
import { SVGRenderer } from 'echarts/renderers';

echartsCore.use([RadarChart, RadarComponent, SVGRenderer]);

export const echarts = echartsCore;
