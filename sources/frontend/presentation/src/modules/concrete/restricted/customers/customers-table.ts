/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * A tabela de tutores: colunas ordenáveis (o código no endereço e o campo da API, nascidos juntos),
 * o vocabulário da situação e a montagem das linhas (formatação, fora do presenter).
 */
import { t } from '../../../../i18n/i18n';
import { formatCpf, formatDate, formatMoney, formatPhone, type SortTerm } from '../../../../domain/index';
import type { CustomerRow, CustomerSituation } from 'petshop-shared-api';

/** Colunas que a tabela ordena de fato: código no endereço → campo da API. */
export const CUSTOMER_SORTS = {
  nome: 'name',
  cpf: 'cpf',
  desde: 'createdAt',
  saldo: 'balance',
  pets: 'petCount',
  unidade: 'unitName',
  situacao: 'situation',
} as const satisfies Record<string, string>;

/** Código de coluna ordenável (o do endereço e o id da coluna na grade). */
export type CustomerSortCode = keyof typeof CUSTOMER_SORTS;

/** A lista permitida de ordenação, que as keys apresentam à guarda. */
export const CUSTOMER_SORT_CODES = Object.keys(CUSTOMER_SORTS) as CustomerSortCode[];

/** Situação no endereço (plural, como se lê o filtro) → situação da API. */
export const CUSTOMER_STATUSES = { ativos: 'ativo', inativos: 'inativo', devedores: 'devedor' } as const satisfies Record<
  string,
  CustomerSituation
>;

/** Filtro de situação (o código do endereço). */
export type CustomerStatus = keyof typeof CUSTOMER_STATUSES;

/** Os códigos de situação, na ordem do filtro. */
export const CUSTOMER_STATUS_CODES = Object.keys(CUSTOMER_STATUSES) as CustomerStatus[];

/** Rótulo de cada filtro de situação. */
export const CUSTOMER_STATUS_LABELS: Record<CustomerStatus, string> = {
  get ativos() {
    return t('customers.statuses.ativos');
  },
  get inativos() {
    return t('customers.statuses.inativos');
  },
  get devedores() {
    return t('customers.statuses.devedores');
  },
};

/** Rótulo de cada situação de um tutor. */
export const SITUATION_LABELS: Record<CustomerSituation, string> = {
  get ativo() {
    return t('customers.situations.ativo');
  },
  get inativo() {
    return t('customers.situations.inativo');
  },
  get devedor() {
    return t('customers.situations.devedor');
  },
};

/** Linhas por página da lista de tutores. */
export const CUSTOMER_PAGE_SIZE = 25 as const;

/** Ordem do endereço → ordem da API (os códigos já passaram pela guarda das keys). */
export function customerSortToApi(sort: readonly SortTerm[]): SortTerm[] {
  return sort.map((term) => ({ field: CUSTOMER_SORTS[term.field as CustomerSortCode] ?? term.field, desc: term.desc }));
}

/** O que a linha mostra, já pronto para leitura. */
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
  /** Centavos (o fiado é negativo). */
  balance: number;
  balanceLabel: string;
  sinceLabel: string;
}

/** Campos de leitura de uma linha da API. */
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
