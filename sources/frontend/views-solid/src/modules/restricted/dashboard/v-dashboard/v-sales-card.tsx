/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { type Element } from 'solid-js';
import type { ViewProps } from 'wdc-cube-solid';
import { SalesCardScope } from 'petshop-frontend-presentation/dashboard';
import { I18n, t } from 'petshop-frontend-presentation/i18n';
import { Chart, cssVar, type ChartOption } from '../../../../components/ui';
import { Frame } from './frame';
import { linkAction } from './helpers';

/** Faturamento: hoje e as barras do período. */
export function SalesCardView(props: ViewProps<SalesCardScope>): Element {
  const s = props.scope;
  const option = (): ChartOption => ({
    grid: { left: 48, right: 8, top: 10, bottom: 24 },
    tooltip: { trigger: 'axis', formatter: (params: { dataIndex: number }[]) => s.daily[params[0]!.dataIndex]?.hint ?? '' },
    xAxis: { type: 'category', data: s.daily.map((day) => day.label), axisTick: { show: false }, axisLabel: { color: cssVar('--ink-mute') } },
    yAxis: {
      type: 'value',
      splitLine: { lineStyle: { color: cssVar('--line-soft') } },
      axisLabel: {
        color: cssVar('--ink-mute'),
        formatter: (value: number) =>
          value >= 1000 ? t('dashboard.sales.thousands', { value: I18n.INSTANCE.number(Math.round(value / 1000)) }) : I18n.INSTANCE.number(value),
      },
    },
    series: [{ type: 'bar', data: s.daily.map((day) => day.reais), itemStyle: { color: cssVar('--brand-600'), borderRadius: [3, 3, 0, 0] }, barMaxWidth: 18 }],
  });
  return (
    <Frame card={s} class="dash-wide" action={linkAction(t('dashboard.sales.open'), () => void s.onOpenSales())}>
      <div class="kpis dash-kpis">
        <div class="kpi">
          <strong>{s.revenueLabel}</strong>
          <span>{t('dashboard.sales.today', { count: s.count })}</span>
        </div>
        <div class="kpi">
          <strong>{s.ticketLabel}</strong>
          <span>{t('dashboard.sales.ticket')}</span>
        </div>
        <div class="kpi">
          <strong>{s.periodTotalLabel}</strong>
          <span>{s.periodLabel}</span>
        </div>
      </div>
      <Chart option={option()} height={200} ariaLabel={t('dashboard.sales.aria', { period: s.periodLabel, total: s.periodTotalLabel })} />
    </Frame>
  );
}
