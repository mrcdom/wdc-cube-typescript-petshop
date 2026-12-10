/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Acesso da tela de vendas à API: a página da lista, a exportação e os usuários (vendedores). Só
 * pedidos e respostas; quem mostra o resultado (e muda o scope) é o presenter.
 */
import { SaleExport, SaleQuery, UserQuery, type SalePeriod as ApiSalePeriod } from 'petshop-shared-api';
import { apiSession } from '../../../../infra/index';
import type { SalesExport, SalesPage, SalesQuery, Seller } from './sales.types';

/** Os filtros e a ordem da consulta numa ação de lista (a página e a exportação). */
function filtered<A extends SaleQuery | SaleExport>(action: A, query: SalesQuery): A {
  action
    .unit(query.unitId)
    .period(query.period as ApiSalePeriod)
    .seller(query.sellerId)
    .method(query.method)
    .sort(query.sort);
  return action;
}

/** Uma página da lista. */
export async function fetchSalesPage(query: SalesQuery): Promise<SalesPage> {
  return (await filtered(new SaleQuery(), query).page(query.page, query.size).run(apiSession())).page;
}

/** Todas as vendas da consulta, para o CSV (com o total, que pode passar do que veio). */
export async function exportSales(query: SalesQuery): Promise<SalesExport> {
  return (await filtered(new SaleExport(), query).run(apiSession())).rows;
}

/** Os usuários (os vendedores saem deles). */
export function fetchSellers(): Promise<Seller[]> {
  return new UserQuery().run(apiSession()).then(({ users }): Seller[] => users);
}
