/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 */
import { type Element } from 'solid-js';
import type { ViewProps } from 'wdc-cube-solid';
import { SalesReportScope } from 'petshop-frontend-presentation/reports';
import { I18n, t } from 'petshop-frontend-presentation/i18n';
import { Card, Chart, cssVar, Segmented, type ChartOption } from '../../../../components/ui';
import { axisStyle } from './helpers';
import { TabFrame } from './tab-frame';

export function SalesReportView(props: ViewProps<SalesReportScope>): Element {
  const s = props.scope;
  const lines = (): ChartOption => ({
    grid: { left: 52, right: 16, top: 36, bottom: 28 },
    legend: { top: 0 },
    tooltip: { trigger: 'axis', valueFormatter: (value: number) => I18n.INSTANCE.money(Math.round(value * 100)) },
    xAxis: { type: 'category', data: s.rows.map((row) => row.label), ...axisStyle() },
    yAxis: {
      type: 'value',
      ...axisStyle(),
      axisLabel: {
        color: cssVar('--ink-mute'),
        formatter: (value: number) => (value >= 1000 ? t('reports.thousands', { value: I18n.INSTANCE.number(value / 1000) }) : I18n.INSTANCE.number(value)),
      },
    },
    series: s.series.map((serie) => ({ type: 'line', name: serie.name, smooth: true, showSymbol: false, data: s.rows.map((row) => row[serie.key]) })),
  });
  const pie = (): ChartOption => ({
    tooltip: {
      trigger: 'item',
      formatter: (p: { dataIndex: number; percent: number }) =>
        `${s.methods[p.dataIndex]?.label}: ${s.methods[p.dataIndex]?.valueLabel} (${Math.round(p.percent)}%)`,
    },
    legend: { orient: 'vertical', right: 16, top: 'middle' },
    series: [
      { type: 'pie', radius: ['45%', '72%'], center: ['36%', '50%'], label: { show: false }, data: s.methods.map((m) => ({ name: m.label, value: m.value })) },
    ],
  });
  const sellers = (): ChartOption => ({
    grid: { left: 140, right: 70, top: 8, bottom: 8 },
    tooltip: { trigger: 'item', formatter: (p: { dataIndex: number }) => `${s.sellers[p.dataIndex]?.label}: ${s.sellers[p.dataIndex]?.valueLabel}` },
    xAxis: { type: 'value', show: false },
    yAxis: { type: 'category', inverse: true, data: s.sellers.map((x) => x.label), axisTick: { show: false }, ...axisStyle() },
    series: [
      {
        type: 'bar',
        data: s.sellers.map((x) => x.value),
        barMaxWidth: 18,
        itemStyle: { color: cssVar('--brand-600'), borderRadius: [0, 3, 3, 0] },
        label: { show: true, position: 'right', formatter: (p: { dataIndex: number }) => s.sellers[p.dataIndex]?.valueLabel ?? '' },
      },
    ],
  });
  return (
    <TabFrame tab={s}>
      <Card title={t('reports.sales.byUnit')} actions={<strong>{s.totalLabel}</strong>}>
        <Chart option={lines()} height={300} ariaLabel={t('reports.sales.byUnitAria', { total: s.totalLabel })} />
      </Card>
      <div class="report-pair">
        <Card title={t('reports.sales.methods')}>
          <Chart option={pie()} height={260} ariaLabel={t('reports.sales.methodsAria')} />
        </Card>
        <Card
          title={t('reports.sales.sellers')}
          actions={
            <Segmented
              ariaLabel={t('reports.sales.metric')}
              options={[
                { value: 'receita', label: t('reports.sales.revenue') },
                { value: 'vendas', label: t('reports.sales.count') },
              ]}
              value={s.metric}
              onChange={(value) => void s.onMetric(value)}
            />
          }
        >
          <Chart option={sellers()} height={Math.max(200, s.sellers.length * 30 + 20)} ariaLabel={t('reports.sales.sellersAria')} />
        </Card>
      </div>
    </TabFrame>
  );
}

// :: Unidades (mapa do Brasil por estado; malha do IBGE, dados públicos)
