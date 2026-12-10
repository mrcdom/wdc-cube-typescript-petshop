/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 */
import { type ChartNode } from 'petshop-frontend-presentation/reports';
import { cssVar } from '../../../../components/ui';

export const axisStyle = () => ({
  axisLabel: { color: cssVar('--ink-mute') },
  axisLine: { lineStyle: { color: cssVar('--line') } },
  splitLine: { lineStyle: { color: cssVar('--line-soft') } },
});

// :: Vendas

/** O nó como dado de treemap/sunburst do ECharts, com a dica pronta. */
export function echartsTree(node: ChartNode): Record<string, unknown> {
  return { name: node.name, value: node.value, hint: node.hint, children: node.children.length ? node.children.map(echartsTree) : undefined };
}

export const hintTooltip = { formatter: (p: { data?: { hint?: string } }) => p.data?.hint ?? '' };
