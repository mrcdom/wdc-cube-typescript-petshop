/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Grade com os dados no cliente, sobre o TanStack Table (`@tanstack/table-core`, MIT): ordenação, linha de filtros
 * por coluna, agrupamento (recolhível) com soma, rodapé de totais e rolagem virtual pelo `@tanstack/virtual-core`
 * (MIT): só as linhas à vista existem no DOM — o estoque tem milhares. O TanStack faz o pipeline filtrar → agrupar/somar → ordenar → expandir; a grade
 * guarda os gestos do leitor e desenha.
 *
 * O que a grade guarda (filtros, ordem, grupos recolhidos) é estado de leitura desta tela, não do endereço:
 * os dados e o agrupamento vêm do scope.
 */
import {
  aggregationFn_sum,
  columnFilteringFeature,
  columnGroupingFeature,
  constructTable,
  createExpandedRowModel,
  createFilteredRowModel,
  createGroupedRowModel,
  createSortedRowModel,
  rowAggregationFeature,
  rowExpandingFeature,
  rowSortingFeature,
  tableFeatures,
  type ColumnDef,
  type RowData,
} from '@tanstack/table-core';
import { storeReactivityBindings } from '@tanstack/table-core/store-reactivity-bindings';
import { elementScroll, observeElementOffset, observeElementRect, Virtualizer } from '@tanstack/virtual-core';
import { createMemo, createSignal, For, onSettled, Show, untrack, type Element } from 'solid-js';
import { Button } from './controls';
import { Icon } from './icon';
import { I18n, t } from 'petshop-frontend-presentation/i18n';

export type ClientColumn<T> = {
  id: string;
  header: string;
  /** O valor cru da célula: filtra, ordena, agrupa e soma. */
  value: (row: T) => string | number;
  /** O desenho da célula (padrão: o valor formatado). */
  cell?: (row: T) => Element;
  /** Formata um número (célula, grupo e total). */
  format?: (value: number) => string;
  align?: 'left' | 'right' | 'center';
  width?: string;
  /** Sem filtro nem ordem (coluna de ações). */
  plain?: boolean;
  /** Soma nos grupos e no rodapé. */
  sum?: boolean;
};

export type ClientGridProps<T> = {
  columns: readonly ClientColumn<T>[];
  rows: readonly T[];
  rowKey: (row: T) => string | number;
  /** Id da coluna que agrupa (vazio: lista plana). */
  groupBy?: string | undefined;
  loading?: boolean;
  error?: string | undefined;
  onRetry?: () => void;
  empty?: string;
  rowClass?: (row: T) => string | undefined;
  class?: string;
  ariaLabel?: string;
  /** Altura de cada linha, em px (a rolagem virtual precisa dela fixa). */
  rowHeight?: number;
};

type Item<T> = { kind: 'group'; key: string; id: string; label: string; count: number; sums: Record<string, number>; open: boolean } | { kind: 'row'; key: string; row: T };

/** Linhas a mais desenhadas acima e abaixo da área visível (o `overscan` do Virtualizer). */
const OVERSCAN = 8;

/** Texto sem acento e sem caixa, para o filtro. */
function plainText(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

/**
 * Filtro de coluna: texto contém; nas numéricas aceita também `>10`, `<=3`, `=0`.
 */
function matcher(filter: string): (value: string | number) => boolean {
  const text = filter.trim();
  const compare = /^(>=|<=|>|<|=)\s*(-?[\d.,]+)$/.exec(text);
  if (compare) {
    const limit = Number(compare[2]!.replace(/\./g, '').replace(',', '.'));
    const op = compare[1];
    return (value) => {
      if (typeof value !== 'number') return false;
      return op === '>' ? value > limit : op === '<' ? value < limit : op === '>=' ? value >= limit : op === '<=' ? value <= limit : value === limit;
    };
  }
  const needle = plainText(text);
  return (value) => plainText(String(value)).includes(needle);
}

const features = tableFeatures({
  coreReactivityFeature: storeReactivityBindings(),
  columnFilteringFeature,
  columnGroupingFeature,
  rowAggregationFeature,
  rowSortingFeature,
  rowExpandingFeature,
  filteredRowModel: createFilteredRowModel(),
  groupedRowModel: createGroupedRowModel(),
  sortedRowModel: createSortedRowModel(),
  expandedRowModel: createExpandedRowModel(),
  aggregationFns: { sum: aggregationFn_sum },
});

/** Ordem: números pelo valor, textos pelo português. */
const compare = (x: unknown, y: unknown) => (typeof x === 'number' && typeof y === 'number' ? x - y : I18n.INSTANCE.compare(String(x ?? ''), String(y ?? '')));

/** A grade. */
export function ClientGrid<T extends RowData>(props: ClientGridProps<T>): Element {
  const rowHeight = () => props.rowHeight ?? 38;
  const [filters, setFilters] = createSignal<Record<string, string>>({});
  const [sort, setSort] = createSignal<{ id: string; desc: boolean } | undefined>();
  const [closed, setClosed] = createSignal<ReadonlySet<string>>(new Set());

  const template = () => props.columns.map((c) => c.width ?? 'minmax(80px, 1fr)').join(' ');
  const columnOf = (id: string) => props.columns.find((c) => c.id === id);
  const show = (column: ClientColumn<T>, value: string | number) => (typeof value === 'number' && column.format ? column.format(value) : String(value));

  const columns = createMemo<ColumnDef<typeof features, T>[]>(() =>
    props.columns.map((column) => ({
      id: column.id,
      accessorFn: (row: T) => column.value(row) as never,
      enableSorting: !column.plain,
      enableColumnFilter: !column.plain,
      enableGrouping: !column.plain,
      sortFn: (a, b, id) => compare(a.getValue(id), b.getValue(id)),
      filterFn: (row, id, text: string) => matcher(text)(row.getValue(id) as string | number),
      ...(column.sum ? { aggregationFn: 'sum' as const } : {}),
    })),
  );

  /** Valores de grupo (para o estado de expansão: abertos são todos menos os recolhidos pelo leitor). */
  const groupIds = createMemo(() => {
    const group = props.groupBy ? columnOf(props.groupBy) : undefined;
    if (!group) return [];
    return [...new Set(props.rows.map((row) => String(group.value(row))))].map((value) => `${group.id}:${value}`);
  });

  /** Agrupado, os grupos saem na ordem em que aparecem: os dados chegam já em ordem alfabética do grupo. */
  const data = createMemo(() => {
    const group = props.groupBy ? columnOf(props.groupBy) : undefined;
    if (!group) return props.rows as T[];
    return [...props.rows].sort((a, b) => compare(group.value(a), group.value(b)));
  });

  const table = createMemo(() =>
    constructTable({
      features,
      columns: columns(),
      data: data(),
      getRowId: (row) => String(props.rowKey(row)),
      state: {
        columnFilters: Object.entries(filters())
          .filter(([, text]) => text.trim())
          .map(([id, value]) => ({ id, value })),
        sorting: sort() ? [sort()!] : [],
        grouping: props.groupBy ? [props.groupBy] : [],
        expanded: Object.fromEntries(groupIds().filter((id) => !closed().has(id)).map((id) => [id, true])),
      },
      onColumnFiltersChange: () => undefined,
      onSortingChange: () => undefined,
      onGroupingChange: () => undefined,
      onExpandedChange: () => undefined,
    }),
  );

  /** As linhas que passam nos filtros (sem grupos), para o rodapé. */
  const filtered = createMemo(() => table().getFilteredRowModel().rows.map((row) => row.original as T));
  const summed = () => props.columns.filter((c) => c.sum);
  const totals = createMemo(() => Object.fromEntries(summed().map((c) => [c.id, filtered().reduce((total, row) => total + Number(c.value(row)), 0)])));

  const items = createMemo<Item<T>[]>(() =>
    table()
      .getRowModel()
      .rows.map((row): Item<T> => {
        if (row.getIsGrouped()) {
          const label = String(row.getValue(props.groupBy!) ?? '') || t('components.ui.noValue');
          const sums = Object.fromEntries(summed().map((c) => [c.id, Number(row.getValue(c.id))]));
          return { kind: 'group', key: `g:${row.id}`, label, count: row.subRows.length, sums, open: !closed().has(row.id), id: row.id };
        }
        return { kind: 'row', key: row.id, row: row.original as T };
      }),
  );

  // rolagem virtual: o Virtualizer do TanStack diz quais linhas estão à vista; `onChange` vira um sinal do Solid
  let scrollEl: HTMLDivElement | undefined;
  let bodyEl: HTMLDivElement | undefined;
  const [tick, setTick] = createSignal(0);
  const virtualizer = new Virtualizer<HTMLDivElement, HTMLDivElement>({
    count: 0,
    getScrollElement: () => scrollEl ?? null,
    estimateSize: () => untrack(rowHeight),
    overscan: OVERSCAN,
    observeElementRect,
    observeElementOffset,
    scrollToFn: elementScroll,
    // o Virtualizer avisa também de dentro do cálculo da janela (ao receber opções novas): o aviso vira sinal na
    // sequência, fora dele, porque o Solid 2 não aceita escrever estado no meio de um cálculo
    onChange: () => queueMicrotask(() => setTick((n) => n + 1)),
  });
  onSettled(() => virtualizer._didMount());
  /** A janela à vista. As opções que mudam (número de linhas, onde o corpo começa) vão ao Virtualizer aqui mesmo. */
  const range = createMemo(() => {
    tick();
    const all = items();
    if (virtualizer.options.count !== all.length || virtualizer.options.scrollMargin !== (bodyEl?.offsetTop ?? 0)) {
      virtualizer.setOptions({ ...virtualizer.options, count: all.length, scrollMargin: bodyEl?.offsetTop ?? 0 });
      virtualizer._willUpdate();
    }
    const virtual = virtualizer.getVirtualItems();
    const first = virtual[0];
    return {
      total: virtualizer.getTotalSize(),
      offset: first ? first.start - virtualizer.options.scrollMargin : 0,
      visible: virtual.map((v) => all[v.index]).filter((item): item is Item<T> => !!item),
    };
  });

  const toggle = (id: string) => {
    const next = new Set(closed());
    if (!next.delete(id)) next.add(id);
    setClosed(next);
  };
  const cycleSort = (id: string) => {
    const current = sort();
    setSort(!current || current.id !== id ? { id, desc: false } : !current.desc ? { id, desc: true } : undefined);
  };


  const groupLabel = () => (props.groupBy ? columnOf(props.groupBy)?.header : '');

  return (
    <div class={['grid', 'cgrid', props.loading && 'grid-loading', props.class]} style={{ '--grid-cols': template(), '--row-h': `${rowHeight()}px` }}>
      <div ref={(el) => (scrollEl = el)} class="grid-scroll" role="table" aria-label={props.ariaLabel} aria-rowcount={items().length}>
        <div class="cgrid-top">
          <div class="grid-row grid-head" role="row">
            <For each={props.columns}>
              {(column) => (
                <div
                  class={['grid-cell', `align-${column.align ?? 'left'}`]}
                  role="columnheader"
                  aria-sort={sort()?.id === column.id ? (sort()!.desc ? 'descending' : 'ascending') : 'none'}
                >
                  <Show when={!column.plain} fallback={column.header}>
                    <button type="button" class="grid-sort" onClick={() => cycleSort(column.id)}>
                      {column.header}
                      <span class={['grid-sort-mark', sort()?.id === column.id && 'grid-sort-on']} aria-hidden="true">
                        {sort()?.id === column.id ? (sort()!.desc ? '↓' : '↑') : '↕'}
                      </span>
                    </button>
                  </Show>
                </div>
              )}
            </For>
          </div>
          <div class="grid-row cgrid-filters" role="row">
            <For each={props.columns}>
              {(column) => (
                <div class="grid-cell" role="cell">
                  <Show when={!column.plain}>
                    <input
                      class="input cgrid-filter"
                      type="search"
                      placeholder={column.sum || column.format ? '>, <, =' : t('components.ui.filter')}
                      aria-label={t('components.ui.filterColumn', { column: column.header })}
                      value={filters()[column.id] ?? ''}
                      onInput={(event) => setFilters({ ...filters(), [column.id]: event.currentTarget.value })}
                    />
                  </Show>
                </div>
              )}
            </For>
          </div>
        </div>

        <div ref={(el) => (bodyEl = el)} class="cgrid-body" style={{ height: `${range().total}px` }}>
          <div style={{ transform: `translateY(${range().offset}px)` }}>
            <For each={range().visible} keyed={(item: Item<T>) => item.key}>
              {(item) => (
                <Show
                  when={item().kind === 'row' ? (item() as Extract<Item<T>, { kind: 'row' }>) : undefined}
                  fallback={
                    <GroupRow item={item() as Extract<Item<T>, { kind: 'group' }>} columns={props.columns} caption={groupLabel() ?? ''} onToggle={toggle} show={show} />
                  }
                >
                  {(row) => (
                    <div class={['grid-row', 'cgrid-row', props.rowClass?.(row().row)]} role="row">
                      <For each={props.columns}>
                        {(column) => (
                          <div class={['grid-cell', `align-${column.align ?? 'left'}`]} role="cell">
                            {column.cell ? column.cell(row().row) : <span>{show(column, column.value(row().row))}</span>}
                          </div>
                        )}
                      </For>
                    </div>
                  )}
                </Show>
              )}
            </For>
          </div>
        </div>

        <Show when={items().length === 0 && !props.loading && !props.error}>
          <div class="grid-empty">{props.rows.length ? t('components.ui.noRowsPassFilters') : (props.empty ?? t('components.ui.notFound'))}</div>
        </Show>
        <Show when={props.error}>
          <div class="grid-empty grid-error">
            <span>{props.error}</span>
            <Show when={props.onRetry}>
              <Button size="sm" onClick={() => props.onRetry!()}>
                {t('components.ui.retry')}
              </Button>
            </Show>
          </div>
        </Show>

        <Show when={summed().length > 0 && filtered().length > 0}>
          <div class="grid-row cgrid-totals" role="row">
            <For each={props.columns}>
              {(column, index) => (
                <div class={['grid-cell', `align-${column.align ?? 'left'}`]} role="cell">
                  {index() === 0 ? t('components.ui.total', { count: I18n.INSTANCE.number(filtered().length) }) : column.sum ? show(column, totals()[column.id] ?? 0) : ''}
                </div>
              )}
            </For>
          </div>
        </Show>
      </div>
      <Show when={props.loading}>
        <div class="grid-progress" aria-hidden="true" />
      </Show>
    </div>
  );
}

function GroupRow<T>(props: {
  item: Extract<Item<T>, { kind: 'group' }>;
  columns: readonly ClientColumn<T>[];
  caption: string;
  onToggle: (id: string) => void;
  show: (column: ClientColumn<T>, value: number) => string;
}): Element {
  return (
    <div class="grid-row cgrid-group" role="row">
      <For each={props.columns}>
        {(column, index) => (
          <div class={['grid-cell', `align-${column.align ?? 'left'}`]} role="cell">
            <Show when={index() === 0} fallback={column.sum ? <strong>{props.show(column, props.item.sums[column.id] ?? 0)}</strong> : ''}>
              <button type="button" class="cgrid-toggle" aria-expanded={props.item.open ? 'true' : 'false'} onClick={() => props.onToggle(props.item.id)}>
                <Icon name={props.item.open ? 'chevron-down' : 'chevron-right'} size={16} />
                <span>
                  {props.caption}: <strong>{props.item.label}</strong> ({props.item.count})
                </span>
              </button>
            </Show>
          </div>
        )}
      </For>
    </div>
  );
}
