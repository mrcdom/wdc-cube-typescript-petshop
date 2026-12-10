/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 */
import { type Element } from 'solid-js';
import { t } from 'petshop-frontend-presentation/i18n';
import type { ViewProps } from 'wdc-cube-solid';
import { formatMoney } from 'petshop-frontend-presentation/domain';
import { STOCK_GROUPINGS, StockScope, type StockGridRow } from 'petshop-frontend-presentation/stock';
import { Button, Checkbox, ClientGrid, MenuButton, PageHeader, Select, type ClientColumn } from '../../../../components/ui';
import { quantity } from './helpers';

const reais = (value: number) => formatMoney(Math.round(value * 100));

/** Tela do estoque. */
export function StockView(props: ViewProps<StockScope>): Element {
  const s = props.scope;
  const columns: ClientColumn<StockGridRow>[] = [
    { id: 'sku', header: t('stock.col.sku'), width: '110px', value: (r) => r.sku },
    { id: 'productName', header: t('stock.col.product'), width: 'minmax(220px, 3fr)', value: (r) => r.productName },
    { id: 'categoryName', header: t('stock.col.category'), width: 'minmax(140px, 1.4fr)', value: (r) => r.categoryName },
    { id: 'supplierName', header: t('stock.col.supplier'), width: 'minmax(140px, 1.4fr)', value: (r) => r.supplierName },
    { id: 'quantity', header: t('stock.col.quantity'), align: 'right', width: '90px', value: (r) => r.quantity, format: quantity, sum: true },
    { id: 'minimum', header: t('stock.col.minimum'), align: 'right', width: '90px', value: (r) => r.minimum, format: quantity },
    { id: 'shortage', header: t('stock.col.shortage'), align: 'right', width: '80px', value: (r) => r.shortage, format: quantity, sum: true },
    {
      id: 'statusLabel',
      header: t('stock.col.status'),
      width: '110px',
      value: (r) => r.statusLabel,
      cell: (r) => <strong class={`stock-${r.status}`}>{r.statusLabel}</strong>,
    },
    { id: 'cost', header: t('stock.col.cost'), align: 'right', width: '110px', value: (r) => r.cost, format: reais },
    { id: 'value', header: t('stock.col.value'), align: 'right', width: '130px', value: (r) => r.value, format: reais, sum: true },
    { id: 'batch', header: t('stock.col.batch'), width: '100px', value: (r) => r.batch },
    { id: 'expires', header: t('stock.col.expires'), width: '110px', value: (r) => r.expires },
    {
      id: 'actions',
      header: '',
      plain: true,
      align: 'center',
      width: '100px',
      value: () => '',
      cell: (r) => (
        <MenuButton
          label={t('stock.actions')}
          ariaLabel={t('stock.actionsOf', { name: r.productName })}
          actions={[
            { label: t('stock.movement.kinds.entrada'), onSelect: () => void s.onMove(r.productId, 'entrada') },
            { label: t('stock.movement.kinds.saida'), onSelect: () => void s.onMove(r.productId, 'saida') },
            { label: t('stock.movement.kinds.ajuste'), onSelect: () => void s.onMove(r.productId, 'ajuste') },
            { label: t('stock.openProduct'), onSelect: () => void s.onOpenProduct(r.productId) },
          ]}
        />
      ),
    },
  ];
  return (
    <div class="page-fill">
      <PageHeader
        title={t('stock.title')}
        subtitle={s.unitName ? t('stock.unit', { name: s.unitName }) : undefined}
        actions={
          <>
            <Button onClick={() => void s.onCount()}>{t('stock.count')}</Button>
            <Button variant="primary" onClick={() => void s.onNewMovement()}>
              {t('stock.newMovement')}
            </Button>
          </>
        }
      />
      <div class="kpis stock-kpis">
        <div class="kpi">
          <strong>{s.productCountLabel}</strong>
          <span>{t('stock.kpiProducts')}</span>
        </div>
        <div class="kpi">
          <strong>{s.totalValueLabel}</strong>
          <span>{t('stock.kpiValue')}</span>
        </div>
        <div class="kpi stock-kpi-warn">
          <strong>{s.alertLabel}</strong>
          <span>{t('stock.kpiAlerts')}</span>
        </div>
        <div class="kpi stock-kpi-danger">
          <strong>{s.zeroLabel}</strong>
          <span>{t('stock.kpiZero')}</span>
        </div>
      </div>
      <div class="toolbar">
        <Select
          label={t('stock.groupBy')}
          options={s.groupingLabels.map((label, index) => ({ value: String(index), label }))}
          value={String(s.groupingIndex)}
          onChange={(value) => void s.onGroupBy(Number(value) === 0 ? undefined : STOCK_GROUPINGS[Number(value) - 1])}
        />
        <Checkbox label={t('stock.alertsOnly')} checked={s.alertsOnly} onChange={(value) => void s.onAlertsOnly(value)} />
        <Button size="sm" variant="ghost" onClick={() => void s.onRefresh()}>
          {t('stock.refresh')}
        </Button>
        <span class="toolbar-note">{s.shownLabel}</span>
      </div>
      <ClientGrid
        ariaLabel={t('stock.title')}
        columns={columns}
        rows={s.rows}
        rowKey={(r) => r.productId}
        groupBy={s.grouping[0]}
        loading={s.loading}
        error={s.error}
        onRetry={() => void s.onRefresh()}
        empty={s.alertsOnly ? t('stock.emptyAlerts') : t('stock.emptyUnit')}
      />
    </div>
  );
}
