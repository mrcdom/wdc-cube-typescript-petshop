/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Raças: a árvore espécie → grupo → raça (com contagens), a árvore radial centrada no nó escolhido (clicar num
 * nó o traz ao centro; o caminho acima volta) e o painel da raça em foco.
 */
import { createMemo, createSignal, For, Show, type Element } from 'solid-js';
import type { ViewFactory, ViewProps } from 'wdc-cube-solid';
import { BreedsScope, type TaxonNode } from 'petshop-frontend-presentation/breeds';
import { I18n, t } from 'petshop-frontend-presentation/i18n';
import { Button, Card, Chart, CHART_COLORS, cssVar, Icon, PageHeader, type ChartOption } from '../../../components/ui';
import './breeds.css';

/** O caminho da raiz até o nó (inclusive), ou vazio. */
function pathTo(root: TaxonNode, id: string): TaxonNode[] {
  if (root.id === id) return [root];
  for (const child of root.children) {
    const path = pathTo(child, id);
    if (path.length) return [root, ...path];
  }
  return [];
}

const breedIdOf = (node: TaxonNode) => (node.kind === 'raca' ? Number(node.id.replace(/^b:/, '')) : undefined);

/** A tela de raças. */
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
    // cada espécie (ou o ramo do centro) tem a sua cor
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
      tooltip: { formatter: (p: { data: { name: string; value: number } }) => t('breeds.tooltip', { name: p.data.name, pets: I18n.INSTANCE.number(p.data.value) }) },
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

/** A árvore de lista: abre os ramos à mão e o caminho até o nó escolhido. */
function TaxonTree(props: { root: TaxonNode; selected: string; openPath: TaxonNode[]; onPick: (node: TaxonNode) => void }): Element {
  const [open, setOpen] = createSignal<ReadonlySet<string>>(new Set());
  const isOpen = (id: string) => open().has(id) || props.openPath.some((node) => node.id === id);
  const toggle = (id: string) => {
    const next = new Set(open());
    if (!next.delete(id)) next.add(id);
    setOpen(next);
  };
  const Node = (nodeProps: { node: TaxonNode; depth: number }): Element => {
    const n = () => nodeProps.node;
    const branch = () => n().children.length > 0;
    return (
      <li role="treeitem" aria-expanded={branch() ? (isOpen(n().id) ? 'true' : 'false') : undefined} aria-selected={props.selected === n().id ? 'true' : 'false'}>
        <div class={['tree-row', props.selected === n().id && 'tree-row-on']} style={{ 'padding-left': `${nodeProps.depth * 14 + 4}px` }}>
          <button type="button" class="tree-twist" tabindex={-1} aria-hidden="true" style={{ visibility: branch() ? 'visible' : 'hidden' }} onClick={() => toggle(n().id)}>
            <Icon name={isOpen(n().id) ? 'chevron-down' : 'chevron-right'} size={14} />
          </button>
          <button type="button" class="tree-label" onClick={() => props.onPick(n())}>
            <span>{n().name}</span>
            <span class="tree-count">{I18n.INSTANCE.number(n().pets)}</span>
          </button>
        </div>
        <Show when={branch() && isOpen(n().id)}>
          <ul role="group">
            <For each={n().children}>{(child) => <Node node={child} depth={nodeProps.depth + 1} />}</For>
          </ul>
        </Show>
      </li>
    );
  };
  return (
    <ul class="tree" role="tree" aria-label={t('breeds.tree')}>
      <Node node={props.root} depth={0} />
    </ul>
  );
}

/** Registra as views de raças. */
export function registerViews(rv: typeof ViewFactory.register): void {
  rv(BreedsScope, BreedsView);
}
