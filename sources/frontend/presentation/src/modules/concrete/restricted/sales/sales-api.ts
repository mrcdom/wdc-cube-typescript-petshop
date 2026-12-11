/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Access of the sales screen to the API: the list page, the export and the users (sellers). Only
 * requests and responses; whoever shows the result (and changes the scope) is the presenter.
 */
import { SaleExport, SaleQuery, UserQuery, type PageSize, type SalePeriod as ApiSalePeriod } from 'petshop-shared-api';
import { apiSession } from '../../../../infra/index';
import type { SalesExport, SalesPage, SalesQuery, Seller } from './sales.types';

/** The query's filters and order (the list action's and the export's fields). */
function filters(query: SalesQuery) {
  return { unit: query.unitId, period: query.period as ApiSalePeriod, seller: query.sellerId, method: query.method, sort: query.sort };
}

/** A page of the list. */
export async function fetchSalesPage(query: SalesQuery): Promise<SalesPage> {
  return (await new SaleQuery({ ...filters(query), page: query.page, size: query.size as PageSize }).run(apiSession())).page;
}

/** All sales of the query, for the CSV (with the total, which may exceed what came). */
export async function exportSales(query: SalesQuery): Promise<SalesExport> {
  return (await new SaleExport(filters(query)).run(apiSession())).rows;
}

/** The users (the sellers come from them). */
export function fetchSellers(): Promise<Seller[]> {
  return new UserQuery().run(apiSession()).then(({ users }): Seller[] => users);
}
