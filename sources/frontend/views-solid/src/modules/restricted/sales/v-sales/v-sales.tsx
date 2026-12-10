/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 */
import { Show, type Element } from 'solid-js';
import type { ViewProps } from 'wdc-cube-solid';
import { SalesScope } from 'petshop-frontend-presentation/sales';
import { t } from 'petshop-frontend-presentation/i18n';
import { Slot } from '../../../../components/slot';
import { Button, DataGrid, PageHeader, Pagination, Select } from '../../../../components/ui';
import { columns } from './helpers';

/** Lista de vendas. */
export function SalesView(props: ViewProps<SalesScope>): Element {
  const s = props.scope;
  const indexOptions = (labels: readonly string[]) => labels.map((label, index) => ({ value: String(index), label }));
  return (
    <div class="page-fill">
      <PageHeader
        title={s.title}
        subtitle={s.periodLabel}
        actions={
          <Button disabled={s.exporting || s.total === 0} onClick={() => void s.onExportCsv()}>
            {s.exporting ? t('sales.exporting') : t('sales.exportCsv')}
          </Button>
        }
      />
      <div class="toolbar">
        <Slot scope={s.periodPicker} />
        <Select
          label={t('sales.seller')}
          options={indexOptions(s.sellerOptions)}
          value={String(s.sellerIndex)}
          onChange={(value) => void s.onSelectSeller(Number(value))}
        />
        <Select
          label={t('sales.paymentLabel')}
          options={indexOptions(s.methodOptions)}
          value={String(s.methodIndex)}
          onChange={(value) => void s.onSelectMethod(Number(value))}
        />
        <span class="toolbar-note sales-summary">{s.summaryLabel}</span>
      </div>
      <Show when={s.exportNote}>
        <p class="notice" role="status">
          {s.exportNote}
        </p>
      </Show>
      <DataGrid
        ariaLabel={t('sections.vendas')}
        rowKey={(row) => row.id}
        columns={columns()}
        rows={s.rows}
        sort={s.effectiveSort}
        onSort={(sort) => void s.onGridRequest({ sort, page: 1 })}
        onRowClick={(row) => void s.onOpenSale(row.id)}
        loading={s.loading}
        error={s.error}
        onRetry={() => void s.onRetry()}
        empty={t('sales.empty')}
        footer={<Pagination page={s.page} pageSize={s.pageSize} total={s.total} onPage={(page) => void s.onSelectPage(page)} />}
      />
    </div>
  );
}
