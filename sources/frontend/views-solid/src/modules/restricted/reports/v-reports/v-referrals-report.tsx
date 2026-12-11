/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { For, type Element } from 'solid-js';
import type { ViewProps } from 'wdc-cube-solid';
import { ReferralsReportScope } from 'petshop-frontend-presentation/reports';
import { t } from 'petshop-frontend-presentation/i18n';
import { Card, Chart, cssVar, type ChartOption } from '../../../../components/ui';
import { TabFrame } from './tab-frame';

export function ReferralsReportView(props: ViewProps<ReferralsReportScope>): Element {
  const s = props.scope;
  const option = (): ChartOption => {
    const ids = new Set(s.nodes.map((node) => node.id));
    return {
      tooltip: {
        formatter: (p: { dataType: string; data: { name?: string; referrals?: number } }) =>
          p.dataType === 'node' ? t('reports.referrals.node', { name: p.data.name, count: p.data.referrals }) : '',
      },
      series: [
        {
          type: 'graph',
          layout: 'force',
          roam: true,
          draggable: true,
          force: { repulsion: 90, edgeLength: [30, 80], gravity: 0.08 },
          edgeSymbol: ['none', 'arrow'],
          edgeSymbolSize: 6,
          lineStyle: { color: cssVar('--line'), width: 1 },
          label: { show: false },
          emphasis: { focus: 'adjacency', label: { show: true } },
          data: s.nodes.map((node) => ({
            id: String(node.id),
            name: node.name,
            referrals: node.referrals,
            symbolSize: 6 + Math.sqrt(node.referrals) * 6,
            itemStyle: { color: node.referrals ? cssVar('--brand-600') : cssVar('--ink-mute') },
            label: { show: node.referrals >= 3 },
          })),
          links: s.nodes.flatMap((node) =>
            node.targets.filter((target) => ids.has(target)).map((target) => ({ source: String(node.id), target: String(target) })),
          ),
        },
      ],
    };
  };
  return (
    <TabFrame tab={s}>
      <div class="report-graph">
        <Card title={t('reports.referrals.who')} actions={<span class="muted">{s.summary}</span>}>
          <Chart option={option()} height={520} ariaLabel={t('reports.referrals.graphAria', { summary: s.summary })} />
        </Card>
        <Card title={t('reports.referrals.top')}>
          <ol class="report-top">
            <For each={s.top}>{(line) => <li>{line}</li>}</For>
          </ol>
        </Card>
      </div>
    </TabFrame>
  );
}

// :: Comprados juntos
