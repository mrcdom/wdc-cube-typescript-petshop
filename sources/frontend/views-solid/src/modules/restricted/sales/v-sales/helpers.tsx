/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { SalesScope } from 'petshop-frontend-presentation/sales';
import { t } from 'petshop-frontend-presentation/i18n';
import { type GridColumn } from '../../../../components/ui';

type SaleLine = SalesScope['rows'][number];

/** List columns (a function: the text comes out in the language picked at startup). */
export const columns = (): GridColumn<SaleLine>[] => [
  { id: 'id', header: t('sales.col.number'), sortable: true, align: 'right', width: '80px', cell: (r) => r.id },
  { id: 'at', header: t('sales.col.date'), sortable: true, width: '150px', cell: (r) => r.atLabel },
  { id: 'customerName', header: t('sales.col.customer'), sortable: true, width: 'minmax(180px, 2fr)', cell: (r) => <span>{r.customerName || '—'}</span> },
  { id: 'sellerName', header: t('sales.col.seller'), sortable: true, width: 'minmax(140px, 1fr)', cell: (r) => <span>{r.sellerName}</span> },
  { id: 'itemCount', header: t('sales.col.items'), sortable: true, align: 'right', width: '80px', cell: (r) => r.itemCount },
  { id: 'methods', header: t('sales.col.payment'), width: 'minmax(120px, 1fr)', cell: (r) => <span>{r.methodsLabel}</span> },
  { id: 'status', header: t('sales.col.status'), sortable: true, width: '110px', cell: (r) => <strong class={`sale-${r.status}`}>{r.statusLabel}</strong> },
  { id: 'total', header: t('sales.col.total'), sortable: true, align: 'right', width: '120px', cell: (r) => r.totalLabel },
];
