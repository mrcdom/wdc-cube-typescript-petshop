/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 */
import { CustomerRowScope } from 'petshop-frontend-presentation/customers';
import { t } from 'petshop-frontend-presentation/i18n';
import { type GridColumn } from '../../../../components/ui';

export const columns = (): GridColumn<CustomerRowScope>[] => [
  { id: 'nome', header: t('customers.columns.name'), sortable: true, width: 'minmax(200px, 2fr)', cell: (r) => <span>{r.name}</span> },
  { id: 'cpf', header: t('customers.columns.cpf'), sortable: true, width: '140px', cell: (r) => r.cpfLabel },
  { id: 'telefone', header: t('customers.columns.phone'), width: '150px', cell: (r) => r.phoneLabel },
  { id: 'email', header: t('customers.columns.email'), width: 'minmax(180px, 2fr)', cell: (r) => <span>{r.email}</span> },
  { id: 'unidade', header: t('customers.columns.unit'), sortable: true, width: '140px', cell: (r) => r.unitName },
  { id: 'pets', header: t('customers.columns.pets'), sortable: true, align: 'right', width: '80px', cell: (r) => r.petCount },
  {
    id: 'situacao',
    header: t('customers.columns.situation'),
    sortable: true,
    width: '110px',
    cell: (r) => <strong class={`situation-${r.situation}`}>{r.situationLabel}</strong>,
  },
  {
    id: 'saldo',
    header: t('customers.columns.balance'),
    sortable: true,
    align: 'right',
    width: '120px',
    cell: (r) => <span class={r.balance < 0 ? 'tone-danger' : undefined}>{r.balance === 0 ? '—' : r.balanceLabel}</span>,
  },
];
