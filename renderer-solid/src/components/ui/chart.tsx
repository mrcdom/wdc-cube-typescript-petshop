/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Gráfico (Apache ECharts), carregado sob demanda: o ECharts só é baixado na primeira vez que uma tela desenha um
 * gráfico (ou carrega um mapa). Aqui ficam as peças leves — cores, tokens do tema e os tipos —, que não puxam o
 * ECharts para o pacote principal.
 */
import type { EChartsCoreOption } from 'echarts/core';
import { lazy, Loading, type Element } from 'solid-js';

export type ChartOption = EChartsCoreOption;

/** Cores da marca para as séries (o tema do ECharts fica de fora: cada gráfico diz as suas). */
export const CHART_COLORS = ['#13706a', '#e0a33a', '#3b6fb0', '#c2474b', '#8257c9', '#26a69a', '#d9609b', '#6f9a2f'];

/** Lê um token do tema (variável CSS) para usar no gráfico. */
export function cssVar(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

export type ChartProps = {
  option: ChartOption;
  height?: number | string;
  class?: string;
  ariaLabel?: string;
  /** Clique num ponto/fatia (dados do ECharts). */
  onClick?: (params: { name: string; dataIndex: number; data: unknown }) => void;
};

const ChartImpl = lazy(() => import('./chart-impl'));

/** O gráfico; enquanto o ECharts chega (só na primeira vez), um espaço reservado da mesma altura. */
export function Chart(props: ChartProps): Element {
  const height = () => (typeof props.height === 'number' ? `${props.height}px` : (props.height ?? '280px'));
  return (
    <Loading fallback={<div class={['chart', 'lazy-loading', props.class]} style={{ height: height() }} aria-busy="true" />}>
      <ChartImpl {...props} />
    </Loading>
  );
}

/** Carrega e registra um mapa (GeoJSON em `public/`), uma vez por nome; traz o ECharts junto, se ainda não veio. */
export async function loadMap(name: string, url: string): Promise<void> {
  return (await import('./chart-impl')).loadMap(name, url);
}
