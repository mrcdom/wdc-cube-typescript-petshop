/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 */
import { t } from 'petshop-frontend-presentation/i18n';
import { SupplierListScope } from 'petshop-frontend-presentation/suppliers';
import { type GridColumn } from '../../../../components/ui';

type SupplierRow = SupplierListScope['rows'][number];

export const columns = (): GridColumn<SupplierRow>[] => [
  { id: 'name', header: t('suppliers.list.colSupplier'), width: 'minmax(220px, 2fr)', cell: (r) => <span>{r.name}</span> },
  { id: 'cnpj', header: t('suppliers.list.colCnpj'), width: '170px', cell: (r) => r.cnpj },
  { id: 'contact', header: t('suppliers.list.colContact'), width: 'minmax(140px, 1fr)', cell: (r) => <span>{r.contact}</span> },
  { id: 'phone', header: t('suppliers.list.colPhone'), width: '150px', cell: (r) => r.phone },
  { id: 'lead', header: t('suppliers.list.colLead'), align: 'right', width: '90px', cell: (r) => r.leadLabel },
  { id: 'products', header: t('suppliers.list.colProducts'), align: 'right', width: '100px', cell: (r) => r.productCount },
  {
    id: 'open',
    header: t('suppliers.list.colOpen'),
    align: 'right',
    width: '110px',
    cell: (r) => <span class={r.openOrders > 0 ? 'tone-warn' : undefined}>{r.openOrders}</span>,
  },
];
