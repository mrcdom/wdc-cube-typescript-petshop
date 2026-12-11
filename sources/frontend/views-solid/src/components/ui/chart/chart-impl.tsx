/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Chart implementation (loaded on demand by the `Chart` in `chart.tsx`): a thin bridge to Apache ECharts (Apache-2.0), with modular import — only the chart types
 * registered here go into the bundle. The option is derived from the scope by the view; the component only applies, resizes and
 * releases it.
 */
import { BarChart, GaugeChart, GraphChart, LineChart, MapChart, PieChart, SunburstChart, TreeChart, TreemapChart } from 'echarts/charts';
import { DataZoomComponent, GeoComponent, GridComponent, LegendComponent, MarkLineComponent, TooltipComponent, VisualMapComponent } from 'echarts/components';
import * as echarts from 'echarts/core';
import { SVGRenderer } from 'echarts/renderers';
import { createEffect, onCleanup, onSettled, type Element } from 'solid-js';

echarts.use([
  LineChart,
  BarChart,
  PieChart,
  GaugeChart,
  TreemapChart,
  SunburstChart,
  GraphChart,
  TreeChart,
  MapChart,
  GeoComponent,
  VisualMapComponent,
  GridComponent,
  TooltipComponent,
  LegendComponent,
  DataZoomComponent,
  MarkLineComponent,
  SVGRenderer,
]);

import { CHART_COLORS, type ChartProps } from './chart';

const maps = new Map<string, Promise<void>>();

/**
 * Loads and registers a map (GeoJSON served from `public/`), once per name. Resolves when the map can be
 * used in a `series: [{ type: 'map', map: name }]`.
 */
export function loadMap(name: string, url: string): Promise<void> {
  let loading = maps.get(name);
  if (!loading) {
    loading = fetch(url)
      .then((response) => {
        if (!response.ok) throw new Error(`Mapa ${name}: HTTP ${response.status}`);
        return response.json();
      })
      .then((geo) => echarts.registerMap(name, geo));
    loading.catch(() => maps.delete(name));
    maps.set(name, loading);
  }
  return loading;
}

/** The chart. */
export default function Chart(props: ChartProps): Element {
  let host!: HTMLDivElement;
  let chart: echarts.ECharts | undefined;

  onSettled(() => {
    chart = echarts.init(host, undefined, { renderer: 'svg' });
    chart.setOption({ color: CHART_COLORS, textStyle: { fontFamily: 'inherit' }, ...props.option }, { notMerge: true });
    chart.on('click', (params) => props.onClick?.(params as never));
    const observer = new ResizeObserver(() => chart?.resize());
    observer.observe(host);
    return () => {
      observer.disconnect();
      chart?.dispose();
      chart = undefined;
    };
  });

  createEffect(
    () => props.option,
    (option) => {
      chart?.setOption({ color: CHART_COLORS, textStyle: { fontFamily: 'inherit' }, ...option }, { notMerge: true });
    },
  );

  onCleanup(() => chart?.dispose());

  const height = () => (typeof props.height === 'number' ? `${props.height}px` : (props.height ?? '280px'));
  return <div ref={(el) => (host = el)} class={['chart', props.class]} style={{ height: height() }} role="img" aria-label={props.ariaLabel} />;
}
