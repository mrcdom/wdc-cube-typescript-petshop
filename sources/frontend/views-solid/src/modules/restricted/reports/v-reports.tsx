/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Relatórios: abas (cada uma um scope filho) e o seletor de período. Vendas (linhas por unidade, pizza de
 * formas de pagamento, barras de vendedores), Unidades (mapa do Brasil por estado, malha do IBGE, + tabela),
 * Serviços (receita hierárquica + semanas), Pets/Catálogo/Estoque (sunburst, treemap e icicle sobre uma árvore,
 * com a grade em árvore), Indicações (grafo de força) e Comprados juntos (grafo radial em torno de um produto).
 */
import { createMemo, createSignal, For, Show, untrack, type Element } from 'solid-js';
import type { ViewFactory, ViewProps } from 'wdc-cube-solid';
import {
  BasketReportScope,
  ReferralsReportScope,
  ReportsScope,
  SalesReportScope,
  ServicesReportScope,
  TreeReportScope,
  UnitsReportScope,
  type ChartNode,
  type ReportTabScope,
} from 'petshop-frontend-presentation/reports';
import { I18n, t } from 'petshop-frontend-presentation/i18n';
import { hierarchy, partition } from 'd3-hierarchy';
import { Slot } from '../../../components/slot';
import { Button, Card, Chart, CHART_COLORS, cssVar, Icon, loadMap, PageHeader, Segmented, TabBar, type ChartOption } from '../../../components/ui';
import './reports.css';

/** A tela de relatórios. */
export function ReportsView(props: ViewProps<ReportsScope>): Element {
  const s = props.scope;
  return (
    <div class="reports">
      <PageHeader title={s.title} subtitle={s.unitLabel}>
        <div class="reports-period">
          <Slot scope={s.periodPicker} />
        </div>
      </PageHeader>
      <TabBar ariaLabel={s.title} tabs={s.tabs.map((tab) => ({ value: tab.id, label: tab.label }))} value={s.activeTab} onChange={(id) => void s.onSelectTab(id)} />
      <div class="reports-body">
        <Slot scope={s.body} />
      </div>
    </div>
  );
}

/** Espera e falha comuns às abas; o conteúdo só aparece depois da primeira carga. */
function TabFrame(props: { tab: ReportTabScope; children?: Element }): Element {
  const tab = props.tab;
  return (
    <div class={['stack', tab.loading && tab.ready && 'report-reloading']} aria-busy={tab.loading ? 'true' : 'false'}>
      <Show when={tab.error}>
        <p class="form-error" role="alert">
          {tab.error}{' '}
          <Button size="sm" onClick={() => void tab.onRetry()}>
            {t('reports.retry')}
          </Button>
        </p>
      </Show>
      <Show when={tab.ready} fallback={<p class="muted">{tab.loading ? t('reports.loading') : ''}</p>}>
        {props.children}
      </Show>
    </div>
  );
}

const axisStyle = () => ({ axisLabel: { color: cssVar('--ink-mute') }, axisLine: { lineStyle: { color: cssVar('--line') } }, splitLine: { lineStyle: { color: cssVar('--line-soft') } } });

// :: Vendas

export function SalesReportView(props: ViewProps<SalesReportScope>): Element {
  const s = props.scope;
  const lines = (): ChartOption => ({
    grid: { left: 52, right: 16, top: 36, bottom: 28 },
    legend: { top: 0 },
    tooltip: { trigger: 'axis', valueFormatter: (value: number) => I18n.INSTANCE.money(Math.round(value * 100)) },
    xAxis: { type: 'category', data: s.rows.map((row) => row.label), ...axisStyle() },
    yAxis: { type: 'value', ...axisStyle(), axisLabel: { color: cssVar('--ink-mute'), formatter: (value: number) => (value >= 1000 ? t('reports.thousands', { value: I18n.INSTANCE.number(value / 1000) }) : I18n.INSTANCE.number(value)) } },
    series: s.series.map((serie) => ({ type: 'line', name: serie.name, smooth: true, showSymbol: false, data: s.rows.map((row) => row[serie.key]) })),
  });
  const pie = (): ChartOption => ({
    tooltip: { trigger: 'item', formatter: (p: { dataIndex: number; percent: number }) => `${s.methods[p.dataIndex]?.label}: ${s.methods[p.dataIndex]?.valueLabel} (${Math.round(p.percent)}%)` },
    legend: { orient: 'vertical', right: 16, top: 'middle' },
    series: [{ type: 'pie', radius: ['45%', '72%'], center: ['36%', '50%'], label: { show: false }, data: s.methods.map((m) => ({ name: m.label, value: m.value })) }],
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

const MAP_URL = `${import.meta.env.BASE_URL}maps/br-uf.json`;

export function UnitsReportView(props: ViewProps<UnitsReportScope>): Element {
  const s = props.scope;
  const [mapReady, setMapReady] = createSignal(false);
  const [mapError, setMapError] = createSignal('');
  loadMap('BR', MAP_URL).then(
    () => setMapReady(true),
    (caught: unknown) => setMapError(t('reports.units.mapError', { error: String(caught) })),
  );
  const valueOf = (row: { customers: number; revenue: number }) => (s.metric === 'tutores' ? row.customers : row.revenue);
  const labelOf = (row: { customers: number; revenueLabel: string }) => (s.metric === 'tutores' ? t('reports.units.owners', { count: I18n.INSTANCE.number(row.customers) }) : row.revenueLabel);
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
        formatter: (value: number) => s.metric === 'tutores' ? I18n.INSTANCE.number(Math.round(value)) : t('reports.moneyThousands', { value: I18n.INSTANCE.number(Math.round(value / 100000)) }),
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
                { value: 'faturamento', label: t('reports.units.revenue') },
                { value: 'tutores', label: t('reports.units.ownersColumn') },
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

/** O nó como dado de treemap/sunburst do ECharts, com a dica pronta. */
function echartsTree(node: ChartNode): Record<string, unknown> {
  return { name: node.name, value: node.value, hint: node.hint, children: node.children.length ? node.children.map(echartsTree) : undefined };
}

const hintTooltip = { formatter: (p: { data?: { hint?: string } }) => p.data?.hint ?? '' };

/** Grade em árvore: nome, valor e participação, com ramos que abrem e fecham. */
function TreeTable(props: { root: ChartNode }): Element {
  // começa com a raiz aberta (valor inicial: lido uma vez, de propósito)
  const [open, setOpen] = createSignal<ReadonlySet<string>>(new Set([untrack(() => props.root.id)]));
  const toggle = (id: string) => {
    const next = new Set(open());
    if (!next.delete(id)) next.add(id);
    setOpen(next);
  };
  const rows = () => {
    const out: { node: ChartNode; depth: number }[] = [];
    const walk = (node: ChartNode, depth: number) => {
      out.push({ node, depth });
      if (open().has(node.id)) node.children.forEach((child) => walk(child, depth + 1));
    };
    walk(props.root, 0);
    return out;
  };
  return (
    <table class="report-table tree-table">
      <thead>
        <tr>
          <th>{t('reports.tree.name')}</th>
          <th class="num">{t('reports.tree.value')}</th>
          <th class="num">{t('reports.tree.share')}</th>
        </tr>
      </thead>
      <tbody>
        <For each={rows()}>
          {(row) => (
            <tr>
              <td style={{ 'padding-left': `${8 + row.depth * 18}px` }}>
                <Show when={row.node.children.length} fallback={<span class="tree-pad" />}>
                  <button type="button" class="tree-twist" aria-expanded={open().has(row.node.id) ? 'true' : 'false'} aria-label={t('reports.tree.open', { name: row.node.name })} onClick={() => toggle(row.node.id)}>
                    <Icon name={open().has(row.node.id) ? 'chevron-down' : 'chevron-right'} size={14} />
                  </button>
                </Show>
                {row.node.name}
              </td>
              <td class="num">{row.node.valueLabel}</td>
              <td class="num">{row.node.shareLabel}</td>
            </tr>
          )}
        </For>
      </tbody>
    </table>
  );
}

/** Icicle (partição em faixas por nível) com o `partition` do d3-hierarchy, desenhado em SVG; clicar num bloco o
 * amplia, clicar na faixa de cima volta. */
function Icicle(props: { root: ChartNode; height?: number }): Element {
  const [focus, setFocus] = createSignal<ChartNode | undefined>();
  const shown = () => focus() ?? props.root;
  const W = 1000;
  const H = () => props.height ?? 360;
  /** Os blocos: o d3 soma as folhas (o valor de cada ramo é a soma das filhas) e reparte a largura e os níveis. */
  const boxes = createMemo(() => {
    const root = hierarchy(shown(), (node) => node.children)
      .sum((node) => (node.children.length ? 0 : node.value))
      .sort((a, b) => (b.value ?? 0) - (a.value ?? 0));
    return partition<ChartNode>().size([W, H()]).padding(1)(root).descendants().filter((box) => box.x1 - box.x0 > 1);
  });
  type Box = ReturnType<typeof boxes>[number];
  /** A cor vem do ramo de primeiro nível; os níveis de baixo clareiam. */
  const colorOf = (box: Box) => {
    if (box.depth === 0) return cssVar('--brand-800');
    const branch = box.ancestors().find((a) => a.depth === 1)!;
    return CHART_COLORS[(branch.parent?.children?.indexOf(branch) ?? 0) % CHART_COLORS.length]!;
  };
  return (
    <svg class="icicle" viewBox={`0 0 ${W} ${H()}`} role="img" aria-label={t('reports.tree.icicle', { name: shown().name })}>
      <For each={boxes()}>
        {(box) => {
          const width = () => box.x1 - box.x0;
          return (
            <g
              class="icicle-box"
              onClick={() => {
                if (box.depth === 0) setFocus(undefined);
                else if (box.data.children.length) setFocus(box.data);
              }}
              style={{ cursor: box.depth === 0 && focus() ? 'zoom-out' : box.data.children.length ? 'zoom-in' : 'default' }}
            >
              <title>{box.data.hint}</title>
              <rect x={box.x0} y={box.y0} width={width()} height={box.y1 - box.y0} fill={colorOf(box)} opacity={box.depth === 0 ? 1 : 1 - Math.min(0.5, (box.depth - 1) * 0.18)} />
              <Show when={width() > 60}>
                <text x={box.x0 + 6} y={box.y0 + 18} class="icicle-text">
                  {box.data.name.length > width() / 8 ? `${box.data.name.slice(0, Math.floor(width() / 8) - 1)}…` : box.data.name}
                </text>
              </Show>
            </g>
          );
        }}
      </For>
    </svg>
  );
}

export function TreeReportView(props: ViewProps<TreeReportScope>): Element {
  const s = props.scope;
  const option = (): ChartOption => {
    const data = s.tree ? s.tree.children.map(echartsTree) : [];
    if (s.kind === 'pets') {
      return {
        tooltip: hintTooltip,
        series: [{ type: 'sunburst', data, radius: ['12%', '95%'], sort: undefined, label: { rotate: 'radial', minAngle: 8, fontSize: 11 }, itemStyle: { borderColor: '#fff', borderWidth: 1 } }],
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
          levels: [{ itemStyle: { borderColor: '#fff', borderWidth: 2, gapWidth: 2 } }, { itemStyle: { borderColor: '#fff', borderWidth: 1, gapWidth: 1 } }, { colorSaturation: [0.35, 0.6] }],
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

export function ServicesReportView(props: ViewProps<ServicesReportScope>): Element {
  const s = props.scope;
  const revenue = (): ChartOption => ({
    tooltip: hintTooltip,
    series: [{ type: 'sunburst', data: s.revenue ? s.revenue.children.map(echartsTree) : [], radius: ['14%', '95%'], label: { rotate: 'radial', minAngle: 10, fontSize: 11 }, itemStyle: { borderColor: '#fff', borderWidth: 1 } }],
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

export function ReferralsReportView(props: ViewProps<ReferralsReportScope>): Element {
  const s = props.scope;
  const option = (): ChartOption => {
    const ids = new Set(s.nodes.map((node) => node.id));
    return {
      tooltip: { formatter: (p: { dataType: string; data: { name?: string; referrals?: number } }) => (p.dataType === 'node' ? t('reports.referrals.node', { name: p.data.name, count: p.data.referrals }) : '') },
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
          links: s.nodes.flatMap((node) => node.targets.filter((target) => ids.has(target)).map((target) => ({ source: String(node.id), target: String(target) }))),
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

export function BasketReportView(props: ViewProps<BasketReportScope>): Element {
  const s = props.scope;
  const option = (): ChartOption => {
    const others = s.nodes.filter((node) => !node.center);
    const center = s.nodes.find((node) => node.center);
    const max = Math.max(1, ...others.map((node) => node.weight));
    const R = 180;
    return {
      tooltip: { formatter: (p: { dataType: string; data: { name?: string; weight?: number; center?: boolean } }) => (p.dataType === 'node' ? (p.data.center ? p.data.name : t('reports.basket.together', { name: p.data.name, count: p.data.weight })) : '') },
      series: [
        {
          type: 'graph',
          layout: 'none',
          roam: true,
          label: { show: true, position: 'right', fontSize: 11, formatter: (p: { data: { shortName?: string } }) => p.data.shortName ?? '' },
          lineStyle: { color: cssVar('--brand-600'), opacity: 0.5, curveness: 0 },
          data: [
            ...(center ? [{ id: String(center.id), name: center.name, shortName: center.shortName, center: true, x: 0, y: 0, symbolSize: 34, itemStyle: { color: cssVar('--brand-800') }, label: { position: 'bottom', fontWeight: 700 } }] : []),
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
          links: center ? others.map((node) => ({ source: String(center.id), target: String(node.id), lineStyle: { width: 1 + (node.weight / max) * 6 } })) : [],
        },
      ],
    };
  };
  return (
    <TabFrame tab={s}>
      <Card title={s.centerName ? t('reports.basket.withCenter', { name: s.centerName }) : t('reports.tabs.cesta')} actions={<span class="muted">{t('reports.basket.hint')}</span>}>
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

/** Registra as views de relatórios. */
export function registerViews(rv: typeof ViewFactory.register): void {
  rv(ReportsScope, ReportsView);
  rv(SalesReportScope, SalesReportView);
  rv(UnitsReportScope, UnitsReportView);
  rv(TreeReportScope, TreeReportView);
  rv(ServicesReportScope, ServicesReportView);
  rv(ReferralsReportScope, ReferralsReportView);
  rv(BasketReportScope, BasketReportView);
}
