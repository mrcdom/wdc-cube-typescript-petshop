/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { createMemo, For, Show, type Element } from 'solid-js';
import type { ViewProps } from 'wdc-cube-solid';
import { BreedsScope, type TaxonNode } from 'petshop-frontend-presentation/breeds';
import { I18n, t } from 'petshop-frontend-presentation/i18n';
import { Button, Card, Chart, CHART_COLORS, cssVar, Icon, PageHeader, type ChartOption } from '../../../../components/ui';
import { TaxonTree } from './taxon-tree';

/** The path from the root to the node (inclusive), or empty. */
function pathTo(root: TaxonNode, id: string): TaxonNode[] {
  if (root.id === id) return [root];
  for (const child of root.children) {
    const path = pathTo(child, id);
    if (path.length) return [root, ...path];
  }
  return [];
}

const breedIdOf = (node: TaxonNode) => (node.kind === 'breed' ? Number(node.id.replace(/^b:/, '')) : undefined);

/** The breeds screen. */
export function BreedsView(props: ViewProps<BreedsScope>): Element {
  const s = props.scope;
  const path = createMemo(() => (s.tree ? pathTo(s.tree, s.centerId) : []));
  const center = () => path()[path().length - 1] ?? s.tree;
  const pick = (node: TaxonNode) => {
    const breed = breedIdOf(node);
    if (breed !== undefined) void s.onFocusBreed(breed);
    else void s.onFocusNode(node.id);
  };

  const option = (): ChartOption => {
    const root = center();
    if (!root) return {};
    // each species (or the center branch) has its own color
    const branchColor = (index: number) => CHART_COLORS[index % CHART_COLORS.length]!;
    const toData = (node: TaxonNode, depth: number, branch: number): Record<string, unknown> => ({
      name: node.name,
      value: node.pets,
      nodeId: node.id,
      symbolSize: depth === 0 ? 18 : Math.max(5, Math.min(16, 4 + Math.sqrt(node.pets))),
      itemStyle: { color: depth === 0 ? cssVar('--brand-800') : branchColor(branch), borderColor: '#fff' },
      label: depth === 0 ? { fontWeight: 700, fontSize: 13, rotate: 0, position: 'top' } : undefined,
      children: depth < 2 ? node.children.map((child, index) => toData(child, depth + 1, depth === 0 ? index : branch)) : undefined,
    });
    return {
      tooltip: {
        formatter: (p: { data: { name: string; value: number } }) => t('breeds.tooltip', { name: p.data.name, pets: I18n.INSTANCE.number(p.data.value) }),
      },
      series: [
        {
          type: 'tree',
          layout: 'radial',
          top: '16%',
          bottom: '16%',
          left: '16%',
          right: '16%',
          data: [toData(root, 0, 0)],
          symbol: 'circle',
          initialTreeDepth: -1,
          expandAndCollapse: false,
          roam: true,
          animationDurationUpdate: 500,
          label: { fontSize: 11, color: cssVar('--ink') },
          lineStyle: { color: cssVar('--line'), width: 1.2, curveness: 0.4 },
        },
      ],
    };
  };

  return (
    <div class="breeds">
      <PageHeader title={s.title} subtitle={s.summary} />
      <Show when={s.error}>
        <p class="form-error" role="alert">
          {s.error}{' '}
          <Button size="sm" onClick={() => void s.onRetry()}>
            {t('breeds.retry')}
          </Button>
        </p>
      </Show>
      <Show when={s.tree} fallback={<p class="muted">{s.loading ? t('breeds.loading') : ''}</p>}>
        {(tree) => (
          <div class="breeds-layout">
            <Card class="breeds-tree" title={t('breeds.tree')}>
              <TaxonTree root={tree()} selected={s.centerId} openPath={path()} onPick={pick} />
            </Card>
            <Card class="breeds-chart">
              <nav class="crumbs" aria-label={t('breeds.path')}>
                <For each={path()}>
                  {(node, index) => (
                    <>
                      <Show when={index() > 0}>
                        <Icon name="chevron-right" size={14} />
                      </Show>
                      <button type="button" class={['crumb', index() === path().length - 1 && 'crumb-on']} onClick={() => pick(node)}>
                        {node.name}
                      </button>
                    </>
                  )}
                </For>
              </nav>
              <Chart
                option={option()}
                height={540}
                ariaLabel={t('breeds.chartLabel', { name: center()?.name ?? '' })}
                onClick={(p) => {
                  const id = (p.data as { nodeId?: string } | undefined)?.nodeId;
                  const node = id ? findNode(tree(), id) : undefined;
                  if (node && node.id !== s.centerId) pick(node);
                }}
              />
              <p class="muted breeds-hint">{t('breeds.hint')}</p>
            </Card>
            <Card class="breeds-focus" title={s.focusName || t('breeds.focus')}>
              <Show when={s.facts.length} fallback={<p class="muted">{t('breeds.pick')}</p>}>
                <dl class="facts">
                  <For each={s.facts}>
                    {([label, value]) => (
                      <>
                        <dt>{label}</dt>
                        <dd>{value}</dd>
                      </>
                    )}
                  </For>
                </dl>
              </Show>
            </Card>
          </div>
        )}
      </Show>
    </div>
  );
}

function findNode(root: TaxonNode, id: string): TaxonNode | undefined {
  if (root.id === id) return root;
  for (const child of root.children) {
    const found = findNode(child, id);
    if (found) return found;
  }
  return undefined;
}
