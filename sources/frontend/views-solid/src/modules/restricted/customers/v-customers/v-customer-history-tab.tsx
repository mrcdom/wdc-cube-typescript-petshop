/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { type Element } from 'solid-js';
import type { ViewProps } from 'wdc-cube-solid';
import { CustomerEventScope, CustomerHistoryTabScope } from 'petshop-frontend-presentation/customers';
import { t } from 'petshop-frontend-presentation/i18n';
import { DataGrid, type GridColumn } from '../../../../components/ui';
import { columns } from './helpers';

const eventColumns = (): GridColumn<CustomerEventScope>[] => [
  { id: 'date', header: t('customers.history.columns.date'), width: '150px', cell: (e) => e.whenLabel },
  {
    id: 'kind',
    header: t('customers.history.columns.kind'),
    width: '120px',
    cell: (e) => <strong class={e.kind === 'purchase' ? 'tone-info' : 'tone-ok'}>{e.kindLabel}</strong>,
  },
  { id: 'description', header: t('customers.history.columns.description'), width: 'minmax(240px, 3fr)', cell: (e) => <span>{e.description}</span> },
  { id: 'situation', header: t('customers.history.columns.situation'), width: '120px', cell: (e) => e.statusLabel },
  { id: 'amount', header: t('customers.history.columns.amount'), align: 'right', width: '120px', cell: (e) => e.amountLabel },
];

/** The customer's History tab. */
export function CustomerHistoryTabView(props: ViewProps<CustomerHistoryTabScope>): Element {
  const s = props.scope;
  return (
    <div class="stack">
      <div class="kpis">
        <div class="kpi">
          <strong>{s.spentLabel || '—'}</strong>
          <span>{t('customers.history.spent')}</span>
        </div>
        <div class="kpi">
          <strong>{s.visitCount}</strong>
          <span>{t('customers.history.visits')}</span>
        </div>
        <div class="kpi">
          <strong>{s.lastVisitLabel || '—'}</strong>
          <span>{t('customers.history.lastVisit')}</span>
        </div>
      </div>
      <DataGrid
        ariaLabel={t('customers.history.gridAria')}
        class="history-grid"
        columns={eventColumns()}
        rows={s.events}
        loading={s.loading}
        error={s.error}
        onRetry={() => void s.onRetry()}
        empty={t('customers.history.empty')}
      />
    </div>
  );
}
