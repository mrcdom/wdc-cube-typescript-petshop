/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Chart (Apache ECharts), loaded on demand: ECharts is only downloaded the first time a screen draws a
 * chart (or loads a map). Here live the light pieces — colors, theme tokens and the types —, which do not pull
 * ECharts into the main bundle.
 */
import type { EChartsCoreOption } from 'echarts/core';
import { lazy, Loading, type Element } from 'solid-js';

export type ChartOption = EChartsCoreOption;

/** Brand colors for the series (the ECharts theme stays out: each chart states its own). */
export const CHART_COLORS = ['#13706a', '#e0a33a', '#3b6fb0', '#c2474b', '#8257c9', '#26a69a', '#d9609b', '#6f9a2f'];

/** Reads a theme token (CSS variable) for use in the chart. */
export function cssVar(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

export type ChartProps = {
  option: ChartOption;
  height?: number | string;
  class?: string;
  ariaLabel?: string;
  /** Click on a point/slice (ECharts data). */
  onClick?: (params: { name: string; dataIndex: number; data: unknown }) => void;
};

const ChartImpl = lazy(() => import('./chart-impl'));

/** The chart; while ECharts arrives (only the first time), a placeholder of the same height. */
export function Chart(props: ChartProps): Element {
  const height = () => (typeof props.height === 'number' ? `${props.height}px` : (props.height ?? '280px'));
  return (
    <Loading fallback={<div class={['chart', 'lazy-loading', props.class]} style={{ height: height() }} aria-busy="true" />}>
      <ChartImpl {...props} />
    </Loading>
  );
}

/** Loads and registers a map (GeoJSON in `public/`), once per name; brings ECharts along, if it has not come yet. */
export async function loadMap(name: string, url: string): Promise<void> {
  return (await import('./chart-impl')).loadMap(name, url);
}
