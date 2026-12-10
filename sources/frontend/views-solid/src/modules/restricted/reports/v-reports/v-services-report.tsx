/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 */
import { Show, type Element } from 'solid-js';
import type { ViewProps } from 'wdc-cube-solid';
import { ServicesReportScope } from 'petshop-frontend-presentation/reports';
import { I18n, t } from 'petshop-frontend-presentation/i18n';
import { Card, Chart, cssVar, type ChartOption } from '../../../../components/ui';
import { axisStyle, echartsTree, hintTooltip } from './helpers';
import { TabFrame } from './tab-frame';
import { TreeTable } from './tree-table';

export function ServicesReportView(props: ViewProps<ServicesReportScope>): Element {
  const s = props.scope;
  const revenue = (): ChartOption => ({
    tooltip: hintTooltip,
    series: [
      {
        type: 'sunburst',
        data: s.revenue ? s.revenue.children.map(echartsTree) : [],
        radius: ['14%', '95%'],
        label: { rotate: 'radial', minAngle: 10, fontSize: 11 },
        itemStyle: { borderColor: '#fff', borderWidth: 1 },
      },
    ],
  });
  const weeks = (): ChartOption => ({
    grid: { left: 40, right: 12, top: 36, bottom: 28 },
    legend: { top: 0 },
    tooltip: { trigger: 'axis' },
    xAxis: { type: 'category', data: s.weeks.map((week) => week.label), ...axisStyle() },
    yAxis: { type: 'value', ...axisStyle(), axisLabel: { color: cssVar('--ink-mute'), formatter: (value: number) => I18n.INSTANCE.number(value) } },
    series: s.categories.map((name, index) => ({ type: 'bar', name, stack: 'total', data: s.weeks.map((week) => week.values[index] ?? 0), barMaxWidth: 28 })),
  });
  return (
    <TabFrame tab={s}>
      <div class="report-pair">
        <Card title={t('reports.services.revenue')} actions={<strong>{s.totalLabel}</strong>}>
          <Chart option={revenue()} height={380} ariaLabel={t('reports.services.revenueAria', { total: s.totalLabel })} />
        </Card>
        <Card title={t('reports.services.weekly')}>
          <Chart option={weeks()} height={380} ariaLabel={t('reports.services.weeklyAria')} />
        </Card>
      </div>
      <Show when={s.revenue}>
        {(root) => (
          <Card title={t('reports.tree.detail')}>
            <TreeTable root={root()} />
          </Card>
        )}
      </Show>
    </TabFrame>
  );
}

// :: Indicações
