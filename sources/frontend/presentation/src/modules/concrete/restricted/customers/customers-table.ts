/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The customers table: sortable columns (the code in the address and the API field, born together),
 * the situation vocabulary and the assembly of the rows (formatting, outside the presenter).
 */
import { t } from '../../../../i18n/i18n';
import { formatCpf, formatDate, formatMoney, formatPhone, type SortTerm } from '../../../../domain/index';
import type { CustomerRow, CustomerSituation } from 'petshop-shared-api';

/** Columns the table actually sorts: code in the address → API field. */
export const CUSTOMER_SORTS = {
  name: 'name',
  cpf: 'cpf',
  since: 'createdAt',
  balance: 'balance',
  pets: 'petCount',
  unit: 'unitName',
  situation: 'situation',
} as const satisfies Record<string, string>;

/** Sortable column code (the address's one and the column id in the grid). */
export type CustomerSortCode = keyof typeof CUSTOMER_SORTS;

/** The allowed sort list, which the keys present to the guard. */
export const CUSTOMER_SORT_CODES = Object.keys(CUSTOMER_SORTS) as CustomerSortCode[];

/** Customer situation filter: the URL code is the API situation. */
export type CustomerStatus = CustomerSituation;

/** The situation codes, in the filter order. */
export const CUSTOMER_STATUS_CODES: CustomerStatus[] = ['active', 'inactive', 'debtor'];

/** Label of each situation filter. */
export const CUSTOMER_STATUS_LABELS: Record<CustomerStatus, string> = {
  get active() {
    return t('customers.statuses.active');
  },
  get inactive() {
    return t('customers.statuses.inactive');
  },
  get debtor() {
    return t('customers.statuses.debtor');
  },
};

/** Label of each customer situation. */
export const SITUATION_LABELS: Record<CustomerSituation, string> = {
  get active() {
    return t('customers.situations.active');
  },
  get inactive() {
    return t('customers.situations.inactive');
  },
  get debtor() {
    return t('customers.situations.debtor');
  },
};

/** Rows per page of the customer list. */
export const CUSTOMER_PAGE_SIZE = 25 as const;

/** Order from the address → API order (the codes have already passed the keys' guard). */
export function customerSortToApi(sort: readonly SortTerm[]): SortTerm[] {
  return sort.map((term) => ({ field: CUSTOMER_SORTS[term.field as CustomerSortCode] ?? term.field, desc: term.desc }));
}

/** What the row shows, already ready for display. */
export interface CustomerRowFields {
  id: number;
  name: string;
  cpfLabel: string;
  phoneLabel: string;
  email: string;
  unitName: string;
  petCount: number;
  situation: CustomerSituation;
  situationLabel: string;
  /** Cents (on-account debt is negative). */
  balance: number;
  balanceLabel: string;
  sinceLabel: string;
}

/** Display fields of an API row. */
export function customerRowFields(row: CustomerRow): CustomerRowFields {
  return {
    id: row.id,
    name: row.name,
    cpfLabel: formatCpf(row.cpf),
    phoneLabel: row.phones[0] ? formatPhone(row.phones[0]) : '',
    email: row.email,
    unitName: row.unitName,
    petCount: row.petCount,
    situation: row.situation,
    situationLabel: SITUATION_LABELS[row.situation],
    balance: row.balance,
    balanceLabel: row.balance === 0 ? '—' : formatMoney(row.balance),
    sinceLabel: formatDate(row.createdAt),
  };
}
