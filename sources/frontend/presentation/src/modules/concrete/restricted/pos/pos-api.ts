/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * POS access to the API: the search, the sale draft and the service catalog. Only requests and responses;
 * whoever shows the result (and changes the scope) is the presenter.
 */
import { ProductQuery, SaleCreate, SaleGet, SaleUpdate, ServiceQuery, type Page } from 'petshop-shared-api';
import type { Service } from '../../../../domain/index';
import { apiSession } from '../../../../infra/index';
import type { SaleDetail } from '../sales/sales.types';
import type { PosProductHit } from './pos-lines';

/** Search items per page. */
export const POS_SEARCH_SIZE = 25;

/** Active products matching the text (name, SKU, EAN, category), with the unit's stock (`ProductQuery`). */
export function searchProducts(unitId: number, text: string): Promise<Page<PosProductHit>> {
  return new ProductQuery()
    .unit(unitId)
    .search(text)
    .active(true)
    .size(POS_SEARCH_SIZE)
    .run(apiSession())
    .then((o) => o.page);
}

/** The sale (the cart) as it is on the server. */
export async function fetchSale(id: number): Promise<SaleDetail> {
  return (await new SaleGet().id(id).run(apiSession())).sale;
}

/** Creates the sale draft; returns its number. */
export async function createDraft(unitId: number, customerId: number | undefined): Promise<number> {
  const { sale } = await new SaleCreate()
    .unit(unitId)
    .customer(customerId ?? null)
    .run(apiSession());
  return sale.id;
}

/** Sends a change of the draft and returns the sale as it ended up. */
export async function sendChange(action: SaleUpdate): Promise<SaleDetail> {
  return (await action.run(apiSession())).sale;
}

/** Cancela o rascunho. */
export async function cancelSale(id: number): Promise<void> {
  await new SaleUpdate().id(id).cancel().run(apiSession());
}

/** The service catalog. */
export function fetchServices(): Promise<Service[]> {
  return new ServiceQuery().run(apiSession()).then((o) => o.services);
}
