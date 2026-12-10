/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Grade de dados no modo controlado, sobre o TanStack Table (`@tanstack/table-core`, MIT): as linhas, a ordem e a
 * página vêm do scope; a grade só desenha e pede (`onSort`, `onPage`). Serve às listas paginadas no servidor.
 *
 * A tabela do TanStack é um valor derivado do scope, refeito quando as linhas ou a ordem mudam: ela cuida das
 * definições de coluna, dos cabeçalhos e do modelo de linhas, e não guarda estado nenhum (`manualSorting`; a ordem
 * é navegação, do endereço). A identidade de cada linha na tela vem de `rowKey`, não do objeto da tabela.
 */
import { constructTable, rowSortingFeature, tableFeatures, type ColumnDef, type RowData, type SortingState } from '@tanstack/table-core';
import { flexRender } from '@tanstack/table-core/flex-render';
import { storeReactivityBindings } from '@tanstack/table-core/store-reactivity-bindings';
import { createMemo, For, Show, type Element } from 'solid-js';
import { Button } from './controls';
import { Icon } from './icon';
import { I18n, t } from 'petshop-frontend-presentation/i18n';

/** Um termo de ordenação (a forma do `SortTerm` do domínio). */
export type GridSort = { field: string; desc: boolean };

export type GridColumn<T> = {
  /** Identidade da coluna; nas ordenáveis, o código de ordenação da apresentação. */
  id: string;
  header: string;
  cell: (row: T) => Element;
  sortable?: boolean;
  align?: 'left' | 'right' | 'center';
  /** Largura CSS (`120px`, `2fr`, `minmax(160px, 1fr)`). Padrão: `1fr`. */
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
  /** Rodapé (paginação, totais). */
  footer?: Element;
  class?: string;
  ariaLabel?: string;
  /**
   * Identidade da linha (o id do registro). Com ela, uma carga que traz objetos novos para os mesmos registros
   * atualiza as linhas no lugar, em vez de apagar e redesenhar todas.
   */
  rowKey?: (row: T) => string | number;
};

/** Próximo estado da ordem ao clicar num cabeçalho: crescente → decrescente → sem ordem. */
function nextSort(current: readonly GridSort[], field: string): GridSort[] {
  const term = current.find((t) => t.field === field);
  if (!term) return [{ field, desc: false }];
  if (!term.desc) return [{ field, desc: true }];
  return [];
}

const features = tableFeatures({ coreReactivityFeature: storeReactivityBindings(), rowSortingFeature });

/** Desenha um modelo de cabeçalho ou célula do TanStack (texto ou função). */
const render = (template: unknown, context: object) => flexRender(template, context) as Element;

/** A grade. */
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
      // as linhas chegam ordenadas e paginadas pelo servidor; a ordem é pedida ao scope, não guardada aqui
      manualSorting: true,
      onSortingChange: () => undefined,
    });
  });
  const keyOf = (row: { original: RowData }) => (props.rowKey ? props.rowKey(row.original as T) : row.original);
  return (
    <div class={['grid', props.loading && 'grid-loading', props.class]} style={{ '--grid-cols': template() }}>
      <div class="grid-scroll" role="table" aria-label={props.ariaLabel} aria-busy={props.loading ? 'true' : 'false'}>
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

export type PaginationProps = {
  page: number;
  pageSize: number;
  total: number;
  onPage: (page: number) => void;
  disabled?: boolean;
};

/** Paginação: "1–25 de 2.400" e primeira / anterior / página x de y / próxima / última. */
export function Pagination(props: PaginationProps): Element {
  const pages = () => Math.max(1, Math.ceil(props.total / props.pageSize));
  const from = () => (props.total === 0 ? 0 : (props.page - 1) * props.pageSize + 1);
  const to = () => Math.min(props.total, props.page * props.pageSize);
  const fmt = (n: number) => I18n.INSTANCE.number(n);
  const go = (page: number) => {
    const target = Math.min(pages(), Math.max(1, page));
    if (target !== props.page) props.onPage(target);
  };
  const first = () => props.disabled || props.page <= 1;
  const last = () => props.disabled || props.page >= pages();
  return (
    <nav class="pagination" aria-label={t('components.ui.pagination')}>
      <span class="pagination-range">
        {t('components.ui.pageRange', { from: fmt(from()), to: fmt(to()), total: fmt(props.total) })}
      </span>
      <div class="spacer" />
      <button type="button" class="icon-btn" aria-label={t('components.ui.firstPage')} disabled={first()} onClick={() => go(1)}>
        <Icon name="chevrons-left" size={16} />
      </button>
      <button type="button" class="icon-btn" aria-label={t('components.ui.previousPage')} disabled={first()} onClick={() => go(props.page - 1)}>
        <Icon name="chevron-left" size={16} />
      </button>
      <span class="pagination-page">
        {t('components.ui.pageOf', { page: fmt(props.page), pages: fmt(pages()) })}
      </span>
      <button type="button" class="icon-btn" aria-label={t('components.ui.nextPage')} disabled={last()} onClick={() => go(props.page + 1)}>
        <Icon name="chevron-right" size={16} />
      </button>
      <button type="button" class="icon-btn" aria-label={t('components.ui.lastPage')} disabled={last()} onClick={() => go(pages())}>
        <Icon name="chevrons-right" size={16} />
      </button>
    </nav>
  );
}
