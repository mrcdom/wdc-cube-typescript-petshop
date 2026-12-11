/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Acesso do PDV à API: a busca, o rascunho da venda e o catálogo de serviços. Só pedidos e respostas;
 * quem mostra o resultado (e muda o scope) é o presenter.
 */
import { ProductQuery, SaleCreate, SaleGet, SaleUpdate, ServiceQuery, type Page } from 'petshop-shared-api';
import type { Service } from '../../../../domain/index';
import { apiSession } from '../../../../infra/index';
import type { SaleDetail } from '../sales/sales.types';
import type { PosProductHit } from './pos-lines';

/** Itens da busca por página. */
export const POS_SEARCH_SIZE = 25;

/** Produtos ativos que casam com o texto (nome, SKU, EAN, categoria), com o estoque da unidade (`ProductQuery`). */
export function searchProducts(unitId: number, text: string): Promise<Page<PosProductHit>> {
  return new ProductQuery()
    .unit(unitId)
    .search(text)
    .active(true)
    .size(POS_SEARCH_SIZE)
    .run(apiSession())
    .then((o) => o.page);
}

/** A venda (o carrinho) como está no servidor. */
export async function fetchSale(id: number): Promise<SaleDetail> {
  return (await new SaleGet().id(id).run(apiSession())).sale;
}

/** Cria o rascunho da venda; devolve o número dele. */
export async function createDraft(unitId: number, customerId: number | undefined): Promise<number> {
  const { sale } = await new SaleCreate()
    .unit(unitId)
    .customer(customerId ?? null)
    .run(apiSession());
  return sale.id;
}

/** Envia uma mudança do rascunho e devolve a venda como ficou. */
export async function sendChange(action: SaleUpdate): Promise<SaleDetail> {
  return (await action.run(apiSession())).sale;
}

/** Cancela o rascunho. */
export async function cancelSale(id: number): Promise<void> {
  await new SaleUpdate().id(id).cancel().run(apiSession());
}

/** O catálogo de serviços. */
export function fetchServices(): Promise<Service[]> {
  return new ServiceQuery().run(apiSession()).then((o) => o.services);
}
