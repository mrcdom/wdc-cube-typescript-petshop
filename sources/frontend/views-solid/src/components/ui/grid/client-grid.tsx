/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Grid with client-side data, on top of TanStack Table (`@tanstack/table-core`, MIT): sorting, a row of filters
 * per column, (collapsible) grouping with sums, a totals footer and virtual scrolling through `@tanstack/virtual-core`
 * (MIT): only the visible rows exist in the DOM — the stock has thousands. TanStack runs the pipeline filter → group/sum → sort → expand; the grid
 * keeps the reader's gestures and draws.
 *
 * What the grid keeps (filters, sorting, collapsed groups) is reading state of this screen, not of the address:
 * the data and the grouping come from the scope.
 */
import { constructTable, type ColumnDef, type RowData } from '@tanstack/table-core';
import { elementScroll, observeElementOffset, observeElementRect, Virtualizer } from '@tanstack/virtual-core';
import { createMemo, createSignal, For, onSettled, Show, untrack, type Element } from 'solid-js';
import { I18n, t } from 'petshop-frontend-presentation/i18n';
import { Button } from '../form/button';
import { compare, features, matcher } from './client-grid-table';
import { type ClientColumn, type ClientGridProps, type Item } from './client-grid-types';
import { GroupRow } from './group-row';

/** Extra rows drawn above and below the visible area (the Virtualizer's `overscan`). */
const OVERSCAN = 8;

/** The grid. */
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
      sortFn: (a, b, id) => compare(a.getValue(id) as string | number, b.getValue(id) as string | number),
      filterFn: (row, id, text: string) => matcher(text)(row.getValue(id) as string | number),
      ...(column.sum ? { aggregationFn: 'sum' as const } : {}),
    })),
  );

  /** Group values (for the expansion state: open are all except the ones the reader collapsed). */
  const groupIds = createMemo(() => {
    const group = props.groupBy ? columnOf(props.groupBy) : undefined;
    if (!group) return [];
    return [...new Set(props.rows.map((row) => String(group.value(row))))].map((value) => `${group.id}:${value}`);
  });

  /** When grouped, the groups come out in the order they appear: the data already arrive in alphabetical order of the group. */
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
        expanded: Object.fromEntries(
          groupIds()
            .filter((id) => !closed().has(id))
            .map((id) => [id, true]),
        ),
      },
      onColumnFiltersChange: () => undefined,
      onSortingChange: () => undefined,
      onGroupingChange: () => undefined,
      onExpandedChange: () => undefined,
    }),
  );

  /** The rows that pass the filters (without groups), for the footer. */
  const filtered = createMemo(() =>
    table()
      .getFilteredRowModel()
      .rows.map((row) => row.original as T),
  );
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

  // virtual scrolling: TanStack's Virtualizer says which rows are visible; `onChange` becomes a Solid signal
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
    // the Virtualizer also notifies from inside the window computation (when it gets new options): the notice becomes a signal
    // right after, outside of it, because Solid 2 does not allow writing state in the middle of a computation
    onChange: () => queueMicrotask(() => setTick((n) => n + 1)),
  });
  onSettled(() => virtualizer._didMount());
  /** The visible window. The options that change (row count, where the body starts) go to the Virtualizer right here. */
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
                    <GroupRow
                      item={item() as Extract<Item<T>, { kind: 'group' }>}
                      columns={props.columns}
                      caption={groupLabel() ?? ''}
                      onToggle={toggle}
                      show={show}
                    />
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
                  {index() === 0
                    ? t('components.ui.total', { count: I18n.INSTANCE.number(filtered().length) })
                    : column.sum
                      ? show(column, totals()[column.id] ?? 0)
                      : ''}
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
