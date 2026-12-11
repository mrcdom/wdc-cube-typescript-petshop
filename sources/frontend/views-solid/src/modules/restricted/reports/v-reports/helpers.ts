/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { type ChartNode } from 'petshop-frontend-presentation/reports';
import { cssVar } from '../../../../components/ui';

export const axisStyle = () => ({
  axisLabel: { color: cssVar('--ink-mute') },
  axisLine: { lineStyle: { color: cssVar('--line') } },
  splitLine: { lineStyle: { color: cssVar('--line-soft') } },
});

// :: Sales

/** The node as ECharts treemap/sunburst data, with the tooltip ready. */
export function echartsTree(node: ChartNode): Record<string, unknown> {
  return { name: node.name, value: node.value, hint: node.hint, children: node.children.length ? node.children.map(echartsTree) : undefined };
}

export const hintTooltip = { formatter: (p: { data?: { hint?: string } }) => p.data?.hint ?? '' };
