/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 */
import type { SortTerm } from 'petshop-shared-api';

/**
 * Os campos que os repositórios de tutores sabem ordenar (`orderBy`, na forma de `sort`: `situation:asc,balance:desc`),
 * sempre com o desempate pelo id crescente, como o `sortBy` do núcleo. Só valores que comparam igual no banco e no
 * serviço (números, datas ISO, a situação); texto pela ordem do português continua no serviço.
 */
export const CUSTOMER_ORDER_FIELDS = ['id', 'situation', 'balance', 'createdAt'] as const;
export type CustomerOrderField = (typeof CUSTOMER_ORDER_FIELDS)[number];

/** A ordem de tutores como texto (`orderBy`). */
export function customerOrderBy(terms: readonly SortTerm[]): string {
  return terms.map((t) => `${t.field}:${t.desc ? 'desc' : 'asc'}`).join(',');
}

/** Os termos de um `orderBy` de tutores; campo desconhecido é erro. */
export function customerOrderTerms(orderBy: string): { field: CustomerOrderField; desc: boolean }[] {
  return orderBy.split(',').map((part) => {
    const [field, direction] = part.split(':');
    if (!(CUSTOMER_ORDER_FIELDS as readonly string[]).includes(field ?? '') || (direction !== 'asc' && direction !== 'desc')) {
      throw new Error(`customers: ordem desconhecida: ${orderBy}`);
    }
    return { field: field as CustomerOrderField, desc: direction === 'desc' };
  });
}
