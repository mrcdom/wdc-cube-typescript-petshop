/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { createSignal, For, Show, type Element } from 'solid-js';
import type { ViewProps } from 'wdc-cube-solid';
import { UnitsReportScope } from 'petshop-frontend-presentation/reports';
import { I18n, t } from 'petshop-frontend-presentation/i18n';
import { Card, Chart, cssVar, loadMap, Segmented, type ChartOption } from '../../../../components/ui';
import { TabFrame } from './tab-frame';

const MAP_URL = `${import.meta.env.BASE_URL}maps/br-uf.json`;

export function UnitsReportView(props: ViewProps<UnitsReportScope>): Element {
  const s = props.scope;
  const [mapReady, setMapReady] = createSignal(false);
  const [mapError, setMapError] = createSignal('');
  loadMap('BR', MAP_URL).then(
    () => setMapReady(true),
    (caught: unknown) => setMapError(t('reports.units.mapError', { error: String(caught) })),
  );
  const valueOf = (row: { customers: number; revenue: number }) => (s.metric === 'customers' ? row.customers : row.revenue);
  const labelOf = (row: { customers: number; revenueLabel: string }) =>
    s.metric === 'customers' ? t('reports.units.owners', { count: I18n.INSTANCE.number(row.customers) }) : row.revenueLabel;
  const option = (): ChartOption => {
    const byUf = new Map(s.states.map((row) => [row.id.replace(/^BR-/, ''), row]));
    return {
      tooltip: {
        trigger: 'item',
        formatter: (p: { name: string }) => {
          const row = byUf.get(p.name);
          return row ? `${row.state}: ${labelOf(row)}` : t('reports.units.noUnit', { name: p.name });
        },
      },
      visualMap: {
        min: 0,
        max: Math.max(1, ...s.states.map(valueOf)),
        left: 8,
        bottom: 8,
        calculable: false,
        text: [t('reports.units.higher'), t('reports.units.lower')],
        inRange: { color: [cssVar('--brand-100'), cssVar('--brand-700')] },
        formatter: (value: number) =>
          s.metric === 'customers'
            ? I18n.INSTANCE.number(Math.round(value))
            : t('reports.moneyThousands', { value: I18n.INSTANCE.number(Math.round(value / 100000)) }),
      },
      series: [
        {
          type: 'map',
          map: 'BR',
          roam: true,
          zoom: 1.15,
          label: { show: true, fontSize: 9, color: cssVar('--ink-soft') },
          itemStyle: { areaColor: cssVar('--surface-3'), borderColor: cssVar('--surface') },
          emphasis: { label: { show: true, fontWeight: 'bold' }, itemStyle: { areaColor: cssVar('--warn') } },
          data: s.states.map((row) => ({ name: row.id.replace(/^BR-/, ''), value: valueOf(row) })),
        },
      ],
    };
  };
  return (
    <TabFrame tab={s}>
      <div class="report-pair">
        <Card
          title={t('reports.units.map')}
          actions={
            <Segmented
              ariaLabel={t('reports.units.mapMetric')}
              options={[
                { value: 'revenue', label: t('reports.units.revenue') },
                { value: 'customers', label: t('reports.units.ownersColumn') },
              ]}
              value={s.metric}
              onChange={(value) => void s.onMetric(value)}
            />
          }
        >
          <Show when={mapReady()} fallback={<p class={mapError() ? 'form-error' : 'muted'}>{mapError() || t('reports.units.loadingMap')}</p>}>
            <Chart option={option()} height={460} ariaLabel={t('reports.units.mapAria', { metric: s.metricLabel })} />
          </Show>
          <p class="muted tile-legend">{t('reports.units.legend', { metric: s.metricLabel })}</p>
        </Card>
        <Card title={t('reports.units.states')}>
          <table class="report-table">
            <thead>
              <tr>
                <th>{t('reports.units.state')}</th>
                <th class="num">{t('reports.units.ownersColumn')}</th>
                <th class="num">{t('reports.units.revenue')}</th>
              </tr>
            </thead>
            <tbody>
              <For each={[...s.states].sort((a, b) => valueOf(b) - valueOf(a))}>
                {(row) => (
                  <tr>
                    <td>{row.state}</td>
                    <td class="num">{I18n.INSTANCE.number(row.customers)}</td>
                    <td class="num">{row.revenueLabel}</td>
                  </tr>
                )}
              </For>
            </tbody>
          </table>
        </Card>
      </div>
    </TabFrame>
  );
}

// :: Árvores
