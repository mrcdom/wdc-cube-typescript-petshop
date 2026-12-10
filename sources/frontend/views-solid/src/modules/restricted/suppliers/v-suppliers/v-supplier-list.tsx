/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 */
import { Show, type Element } from 'solid-js';
import type { ViewProps } from 'wdc-cube-solid';
import { t } from 'petshop-frontend-presentation/i18n';
import { SupplierListScope } from 'petshop-frontend-presentation/suppliers';
import { Button, DataGrid, PageHeader, Pagination, TextField } from '../../../../components/ui';
import { columns } from './helpers';

/** Lista de fornecedores. */
export function SupplierListView(props: ViewProps<SupplierListScope>): Element {
  const s = props.scope;
  const page = () => s.query.pageIndex + 1;
  return (
    <div class="page-fill">
      <PageHeader
        title={t('suppliers.title')}
        subtitle={s.totalLabel}
        actions={
          <Button variant="primary" onClick={() => void s.onNew()}>
            {t('suppliers.newSupplier')}
          </Button>
        }
      />
      <div class="toolbar">
        <TextField
          class="toolbar-search"
          type="search"
          placeholder={t('suppliers.list.searchPlaceholder')}
          value={s.searchText}
          onInput={s.onSyncSearch}
          onEnter={() => void s.onSearch()}
        />
        <Button onClick={() => void s.onSearch()}>{t('suppliers.list.search')}</Button>
        <Show when={s.search}>
          <Button variant="ghost" onClick={() => void s.onClearSearch()}>
            {t('suppliers.list.clearSearch')}
          </Button>
        </Show>
      </div>
      <DataGrid
        ariaLabel={t('suppliers.title')}
        columns={columns()}
        rows={s.rows}
        onRowClick={(row) => void s.onOpen(row.id)}
        loading={s.loading}
        error={s.error}
        empty={s.search ? t('suppliers.list.emptySearch') : t('suppliers.list.empty')}
        footer={
          <Pagination page={page()} pageSize={s.query.pageSize} total={s.total} onPage={(p) => void s.onQuery({ ...s.query, pageIndex: p - 1 })} />
        }
      />
    </div>
  );
}
