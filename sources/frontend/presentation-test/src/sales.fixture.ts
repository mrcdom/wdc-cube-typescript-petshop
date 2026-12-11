/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Data and test doubles of the Sales tests: summaries, pages, the requested query and the start.
 */
import { SaleExport, SaleQuery, UserQuery, type SortTerm } from 'petshop-shared-api';
import { type SaleSummary, type SalesPage } from 'petshop-frontend-presentation/sales';
import { vi } from 'vitest';
import { mockAction, sessionOf, startPetshop, type Harness } from './harness';

export function summary(id: number, extra: Partial<SaleSummary> = {}): SaleSummary {
  return {
    id,
    unitId: 1,
    cashId: 3,
    sellerId: 2,
    customerId: 10,
    status: 'paid',
    payments: [{ method: 'pix', amount: 12345, installments: 1 }],
    total: 12345,
    at: '2026-12-03T14:05',
    sellerName: 'Bruno Lima',
    customerName: 'Carla Souza',
    unitName: 'São Paulo',
    itemCount: 2,
    methods: ['pix'],
    ...extra,
  };
}

export function pageOf(items: SaleSummary[], page = 0, total = items.length): SalesPage {
  return { items, total, page, size: 25, sum: items.reduce((sum, sale) => sum + sale.total, 0) };
}

/** The query the list sent, read from the action's parameters (as the assertions compare it). */
interface ListQuery {
  unitId: number;
  period: string;
  sellerId?: number | undefined;
  method?: string | undefined;
  page: number;
  size: number;
  sort: SortTerm[];
}

export function queryOf(action: SaleQuery | SaleExport): ListQuery {
  const q = action.queryParams;
  const sort = typeof q['sort'] === 'string' ? q['sort'].split(',').map((term) => ({ field: term.split(':')[0]!, desc: term.endsWith(':desc') })) : [];
  return {
    unitId: q['unit'] as number,
    period: q['period'] as string,
    sellerId: q['seller'] as number | undefined,
    method: q['method'] as string | undefined,
    page: q['page'] as number,
    size: q['size'] as number,
    sort,
  };
}

export function mockList(answer: (query: ListQuery) => SalesPage = () => pageOf([summary(1), summary(2)])) {
  mockAction(UserQuery, () => ({
    users: [
      { id: 2, name: 'Bruno Lima', profile: 'cashier', unitIds: [1] },
      { id: 5, name: 'Dora Alves', profile: 'veterinarian', unitIds: [1] },
      { id: 6, name: 'Edu Reis', profile: 'receptionist', unitIds: [2] },
    ] as never,
  }));
  const list = vi.fn<(query: ListQuery) => void>();
  mockAction(SaleQuery, (action) => {
    const query = queryOf(action);
    list(query);
    return { page: answer(query) };
  });
  return list;
}

export async function start(location: string, profile: 'manager' | 'cashier' = 'manager'): Promise<Harness> {
  return startPetshop(location, { session: sessionOf(profile) });
}
