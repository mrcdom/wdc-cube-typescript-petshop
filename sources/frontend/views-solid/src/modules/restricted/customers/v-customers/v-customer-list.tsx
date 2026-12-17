/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { Show, type Element } from 'solid-js';
import type { ViewProps } from 'wdc-cube-solid';
import { CustomerListScope } from 'petshop-frontend-presentation/customers';
import { t } from 'petshop-frontend-presentation/i18n';
import { Button, DataGrid, PageHeader, Pagination, Select, TextField } from '../../../../components/ui';
import { columns } from './helpers';

/** Customer list. */
export function CustomerListView(props: ViewProps<CustomerListScope>): Element {
  const s = props.scope;
  const statusOptions = () => s.statusOptions.map((option) => ({ value: option.code ?? '*', label: option.label }));
  const unitOptions = () => s.unitOptions.map((option) => ({ value: option.code === undefined ? '*' : String(option.code), label: option.label }));
  return (
    <div class="page-fill">
      <PageHeader
        title={t('customers.title')}
        subtitle={s.countLabel}
        actions={
          <Show when={s.canCreate}>
            <Button variant="primary" onClick={() => void s.onNew()}>
              {t('customers.list.new')}
            </Button>
          </Show>
        }
      />
      <div class="toolbar">
        <TextField
          class="toolbar-search"
          type="search"
          placeholder={t('customers.list.searchPlaceholder')}
          value={s.searchText}
          onInput={s.onSyncSearch}
          onEnter={() => void s.onSearch()}
        />
        <Select
          ariaLabel={t('customers.list.statusAria')}
          options={statusOptions()}
          value={s.status ?? '*'}
          onChange={(value) => void s.onStatus((value === '*' ? undefined : value) as CustomerListScope['status'])}
        />
        <Select
          ariaLabel={t('customers.list.unitAria')}
          options={unitOptions()}
          value={s.unit === undefined ? '*' : String(s.unit)}
          onChange={(value) => void s.onUnit(value === '*' ? undefined : Number(value))}
        />
        <Button disabled={!s.filtered} onClick={() => void s.onClearFilters()}>
          {t('customers.list.clearFilters')}
        </Button>
        <span class="toolbar-note">{t('customers.list.rowHint')}</span>
      </div>
      <DataGrid
        ariaLabel={t('customers.list.gridAria')}
        columns={columns()}
        rows={s.rows}
        sort={s.sort}
        onSort={(sort) => void s.onQuery({ sort, page: 1 })}
        onRowClick={(row) => void row.onOpen()}
        loading={s.loading}
        error={s.error}
        onRetry={() => void s.onRetry()}
        empty={s.filtered ? t('customers.list.emptyFiltered') : t('customers.list.empty')}
        footer={<Pagination page={s.page} pageSize={s.pageSize} total={s.total} onPage={(page) => void s.onQuery({ sort: s.sort, page })} />}
      />
    </div>
  );
}
