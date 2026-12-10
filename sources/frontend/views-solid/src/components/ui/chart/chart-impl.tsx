/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Implementação do gráfico (carregada sob demanda pelo `Chart` de `chart.tsx`): uma ponte fina para o Apache ECharts (Apache-2.0), com import modular — só os tipos de gráfico
 * registrados aqui entram no pacote. A opção é derivada do scope pela view; o componente só aplica, redimensiona e
 * libera.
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
 * Carrega e registra um mapa (GeoJSON servido em `public/`), uma vez por nome. Devolve quando o mapa pode ser
 * usado num `series: [{ type: 'map', map: nome }]`.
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

/** O gráfico. */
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
