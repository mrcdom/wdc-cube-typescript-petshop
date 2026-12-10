/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 */
import { Show, type Element } from 'solid-js';
import type { ViewProps } from 'wdc-cube-solid';
import { TreeReportScope } from 'petshop-frontend-presentation/reports';
import { t } from 'petshop-frontend-presentation/i18n';
import { Card, Chart, type ChartOption } from '../../../../components/ui';
import { echartsTree, hintTooltip } from './helpers';
import { Icicle } from './icicle';
import { TabFrame } from './tab-frame';
import { TreeTable } from './tree-table';

export function TreeReportView(props: ViewProps<TreeReportScope>): Element {
  const s = props.scope;
  const option = (): ChartOption => {
    const data = s.tree ? s.tree.children.map(echartsTree) : [];
    if (s.kind === 'pets') {
      return {
        tooltip: hintTooltip,
        series: [
          {
            type: 'sunburst',
            data,
            radius: ['12%', '95%'],
            sort: undefined,
            label: { rotate: 'radial', minAngle: 8, fontSize: 11 },
            itemStyle: { borderColor: '#fff', borderWidth: 1 },
          },
        ],
      };
    }
    return {
      tooltip: hintTooltip,
      series: [
        {
          type: 'treemap',
          data,
          roam: false,
          leafDepth: 2,
          breadcrumb: { show: true, bottom: 0 },
          label: { show: true, formatter: '{b}' },
          upperLabel: { show: true, height: 22, color: '#fff' },
          levels: [
            { itemStyle: { borderColor: '#fff', borderWidth: 2, gapWidth: 2 } },
            { itemStyle: { borderColor: '#fff', borderWidth: 1, gapWidth: 1 } },
            { colorSaturation: [0.35, 0.6] },
          ],
        },
      ],
    };
  };
  return (
    <TabFrame tab={s}>
      <Card title={s.caption} actions={<strong>{s.totalLabel}</strong>}>
        <Show when={s.kind !== 'estoque'}>
          <p class="muted report-hint">{s.kind === 'pets' ? t('reports.tree.petsHint') : t('reports.tree.treemapHint')}</p>
        </Show>
        <Show when={s.tree}>
          {(tree) => (
            <Show when={s.kind === 'estoque'} fallback={<Chart option={option()} height={440} ariaLabel={s.caption} />}>
              <Icicle root={tree()} height={380} />
              <p class="muted">{t('reports.tree.icicleHint')}</p>
            </Show>
          )}
        </Show>
      </Card>
      <Show when={s.tree}>
        {(tree) => (
          <Card title={t('reports.tree.detail')}>
            <TreeTable root={tree()} />
          </Card>
        )}
      </Show>
    </TabFrame>
  );
}

// :: Serviços
