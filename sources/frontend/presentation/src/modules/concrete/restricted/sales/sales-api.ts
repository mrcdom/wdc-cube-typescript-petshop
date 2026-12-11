/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Access of the sales screen to the API: the list page, the export and the users (sellers). Only
 * requests and responses; whoever shows the result (and changes the scope) is the presenter.
 */
import { SaleExport, SaleQuery, UserQuery, type SalePeriod as ApiSalePeriod } from 'petshop-shared-api';
import { apiSession } from '../../../../infra/index';
import type { SalesExport, SalesPage, SalesQuery, Seller } from './sales.types';

/** The query's filters and order in a list action (the page and the export). */
function filtered<A extends SaleQuery | SaleExport>(action: A, query: SalesQuery): A {
  action
    .unit(query.unitId)
    .period(query.period as ApiSalePeriod)
    .seller(query.sellerId)
    .method(query.method)
    .sort(query.sort);
  return action;
}

/** A page of the list. */
export async function fetchSalesPage(query: SalesQuery): Promise<SalesPage> {
  return (await filtered(new SaleQuery(), query).page(query.page, query.size).run(apiSession())).page;
}

/** All sales of the query, for the CSV (with the total, which may exceed what came). */
export async function exportSales(query: SalesQuery): Promise<SalesExport> {
  return (await filtered(new SaleExport(), query).run(apiSession())).rows;
}

/** The users (the sellers come from them). */
export function fetchSellers(): Promise<Seller[]> {
  return new UserQuery().run(apiSession()).then(({ users }): Seller[] => users);
}
