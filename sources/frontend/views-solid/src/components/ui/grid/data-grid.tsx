/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Data grid in controlled mode, on top of TanStack Table (`@tanstack/table-core`, MIT): the rows, the sorting and the
 * page come from the scope; the grid only draws and asks (`onSort`, `onPage`). It serves the server-paginated lists.
 *
 * The TanStack table is a value derived from the scope, rebuilt when the rows or the sorting change: it takes care of the
 * column definitions, the headers and the row model, and keeps no state at all (`manualSorting`; the sorting
 * is navigation, from the address). The identity of each row on screen comes from `rowKey`, not from the table object.
 */
import { constructTable, rowSortingFeature, tableFeatures, type ColumnDef, type RowData, type SortingState } from '@tanstack/table-core';
import { flexRender } from '@tanstack/table-core/flex-render';
import { storeReactivityBindings } from '@tanstack/table-core/store-reactivity-bindings';
import { createMemo, For, onSettled, Show, type Element } from 'solid-js';
import { t } from 'petshop-frontend-presentation/i18n';
import { Button } from '../form/button';
import { focusableWhileScrolling } from './scroll-focus';

/** A sort term (the shape of the domain's `SortTerm`). */
export type GridSort = { field: string; desc: boolean };

export type GridColumn<T> = {
  /** Column identity; in sortable ones, the presentation's sort code. */
  id: string;
  header: string;
  cell: (row: T) => Element;
  sortable?: boolean;
  align?: 'left' | 'right' | 'center';
  /** CSS width (`120px`, `2fr`, `minmax(160px, 1fr)`). Default: `1fr`. */
  width?: string;
};

export type DataGridProps<T> = {
  columns: readonly GridColumn<T>[];
  rows: readonly T[];
  sort?: readonly GridSort[];
  onSort?: (sort: GridSort[]) => void;
  onRowClick?: (row: T) => void;
  loading?: boolean;
  error?: string | undefined;
  onRetry?: () => void;
  empty?: string;
  /** Footer (pagination, totals). */
  footer?: Element;
  class?: string;
  ariaLabel?: string;
  /**
   * Row identity (the record id). With it, a load that brings new objects for the same records
   * updates the rows in place, instead of deleting and redrawing them all.
   */
  rowKey?: (row: T) => string | number;
};

/** Next sort state when clicking a header: ascending → descending → unsorted. */
function nextSort(current: readonly GridSort[], field: string): GridSort[] {
  const term = current.find((t) => t.field === field);
  if (!term) return [{ field, desc: false }];
  if (!term.desc) return [{ field, desc: true }];
  return [];
}

const features = tableFeatures({ coreReactivityFeature: storeReactivityBindings(), rowSortingFeature });

/** Renders a TanStack header or cell template (text or function). */
const render = (template: unknown, context: object) => flexRender(template, context) as Element;

/** The grid. */
export function DataGrid<T extends RowData>(props: DataGridProps<T>): Element {
  const template = () => props.columns.map((c) => c.width ?? 'minmax(80px, 1fr)').join(' ');
  const sortOf = (id: string) => props.sort?.find((t) => t.field === id);
  const byId = createMemo(() => new Map(props.columns.map((column) => [column.id, column])));
  const table = createMemo(() => {
    const columns: ColumnDef<typeof features, T>[] = props.columns.map((column) => ({
      id: column.id,
      header: column.header,
      accessorFn: (row: T) => row as never,
      cell: (info) => column.cell(info.row.original),
      enableSorting: !!column.sortable,
    }));
    const sorting: SortingState = (props.sort ?? []).map((term) => ({ id: term.field, desc: term.desc }));
    return constructTable({
      features,
      columns,
      data: props.rows as T[],
      state: { sorting },
      // the rows arrive sorted and paginated by the server; the sorting is requested from the scope, not kept here
      manualSorting: true,
      onSortingChange: () => undefined,
    });
  });
  const keyOf = (row: { original: RowData }) => (props.rowKey ? props.rowKey(row.original as T) : row.original);
  let scrollEl!: HTMLDivElement;
  onSettled(() => focusableWhileScrolling(scrollEl));
  return (
    <div class={['grid', props.loading && 'grid-loading', props.class]} style={{ '--grid-cols': template() }}>
      <div ref={(el) => (scrollEl = el)} class="grid-scroll" role="table" aria-label={props.ariaLabel} aria-busy={props.loading ? 'true' : 'false'}>
        <For each={table().getHeaderGroups()}>
          {(group) => (
            <div class="grid-row grid-head" role="row">
              <For each={group.headers} keyed={(header: { id: string }) => header.id}>
                {(header) => {
                  const column = () => byId().get(header().id);
                  const term = () => sortOf(header().id);
                  return (
                    <div
                      class={['grid-cell', `align-${column()?.align ?? 'left'}`]}
                      role="columnheader"
                      aria-sort={term() ? (term()!.desc ? 'descending' : 'ascending') : 'none'}
                    >
                      <Show when={header().column.getCanSort() && props.onSort} fallback={render(header().column.columnDef.header, header().getContext())}>
                        <button type="button" class="grid-sort" onClick={() => props.onSort!(nextSort(props.sort ?? [], header().id))}>
                          {render(header().column.columnDef.header, header().getContext())}
                          <span class={['grid-sort-mark', term() && 'grid-sort-on']} aria-hidden="true">
                            {term() ? (term()!.desc ? '↓' : '↑') : '↕'}
                          </span>
                        </button>
                      </Show>
                    </div>
                  );
                }}
              </For>
            </div>
          )}
        </For>
        <For each={table().getRowModel().rows} keyed={keyOf}>
          {(row) => (
            <div
              class={['grid-row', props.onRowClick && 'grid-row-click']}
              role="row"
              tabindex={props.onRowClick ? 0 : undefined}
              onClick={() => props.onRowClick?.(row().original as T)}
              onKeyDown={(event: KeyboardEvent) => {
                if (event.key === 'Enter' && props.onRowClick) props.onRowClick(row().original as T);
              }}
            >
              <For each={row().getAllCells()} keyed={(cell: { column: { id: string } }) => cell.column.id}>
                {(cell) => (
                  <div class={['grid-cell', `align-${byId().get(cell().column.id)?.align ?? 'left'}`]} role="cell">
                    {render(cell().column.columnDef.cell, cell().getContext())}
                  </div>
                )}
              </For>
            </div>
          )}
        </For>
        <Show when={props.rows.length === 0 && !props.loading && !props.error}>
          <div class="grid-empty">{props.empty ?? t('components.ui.notFound')}</div>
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
      </div>
      <Show when={props.loading}>
        <div class="grid-progress" aria-hidden="true" />
      </Show>
      <Show when={props.footer}>
        <div class="grid-footer">{props.footer}</div>
      </Show>
    </div>
  );
}
