/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { type Element } from 'solid-js';
import type { ViewProps } from 'wdc-cube-solid';
import { BasketReportScope } from 'petshop-frontend-presentation/reports';
import { t } from 'petshop-frontend-presentation/i18n';
import { Card, Chart, CHART_COLORS, cssVar, type ChartOption } from '../../../../components/ui';
import { TabFrame } from './tab-frame';

export function BasketReportView(props: ViewProps<BasketReportScope>): Element {
  const s = props.scope;
  const option = (): ChartOption => {
    const others = s.nodes.filter((node) => !node.center);
    const center = s.nodes.find((node) => node.center);
    const max = Math.max(1, ...others.map((node) => node.weight));
    const R = 180;
    return {
      tooltip: {
        formatter: (p: { dataType: string; data: { name?: string; weight?: number; center?: boolean } }) =>
          p.dataType === 'node' ? (p.data.center ? p.data.name : t('reports.basket.together', { name: p.data.name, count: p.data.weight })) : '',
      },
      series: [
        {
          type: 'graph',
          layout: 'none',
          roam: true,
          label: { show: true, position: 'right', fontSize: 11, formatter: (p: { data: { shortName?: string } }) => p.data.shortName ?? '' },
          lineStyle: { color: cssVar('--brand-600'), opacity: 0.5, curveness: 0 },
          data: [
            ...(center
              ? [
                  {
                    id: String(center.id),
                    name: center.name,
                    shortName: center.shortName,
                    center: true,
                    x: 0,
                    y: 0,
                    symbolSize: 34,
                    itemStyle: { color: cssVar('--brand-800') },
                    label: { position: 'bottom', fontWeight: 700 },
                  },
                ]
              : []),
            ...others.map((node, index) => {
              const angle = (2 * Math.PI * index) / Math.max(1, others.length);
              return {
                id: String(node.id),
                name: node.name,
                shortName: node.shortName,
                weight: node.weight,
                x: Math.cos(angle) * R,
                y: Math.sin(angle) * R,
                symbolSize: 10 + (node.weight / max) * 18,
                itemStyle: { color: CHART_COLORS[index % CHART_COLORS.length] },
                label: { position: Math.cos(angle) >= 0 ? 'right' : 'left' },
              };
            }),
          ],
          links: center
            ? others.map((node) => ({ source: String(center.id), target: String(node.id), lineStyle: { width: 1 + (node.weight / max) * 6 } }))
            : [],
        },
      ],
    };
  };
  return (
    <TabFrame tab={s}>
      <Card
        title={s.centerName ? t('reports.basket.withCenter', { name: s.centerName }) : t('reports.tabs.basket')}
        actions={<span class="muted">{t('reports.basket.hint')}</span>}
      >
        <Chart
          option={option()}
          height={520}
          ariaLabel={t('reports.basket.aria', { name: s.centerName })}
          onClick={(p) => {
            const id = Number((p.data as { id?: string } | undefined)?.id);
            if (id && id !== s.nodes.find((node) => node.center)?.id) void s.onCenter(id);
          }}
        />
      </Card>
    </TabFrame>
  );
}
