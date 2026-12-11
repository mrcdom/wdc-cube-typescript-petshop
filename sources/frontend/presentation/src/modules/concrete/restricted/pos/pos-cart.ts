/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Pure POS calculations: the cart items as the API receives them, the search assembled into rows and the
 * reconciliation of the rows by identity. Nothing here changes the scope: the presenter receives the value and puts it there.
 */
import type { AnimalSize, Service } from '../../../../domain/index';
import type { SaleItemLine } from '../sales/sale-lines';
import type { SaleItemInput } from '../sales/sales.types';
import { isCounterService, plain, productHitOf, type PosProductHit, serviceHitOf, type SearchHit } from './pos-lines';

/** Minimum text to search. */
export const MIN_SEARCH = 2;

/** The cart items, as the API receives them. */
export function cartItemsOf(lines: readonly SaleItemLine[]): SaleItemInput[] {
  return lines.map((line) => ({ kind: line.kind, refId: line.refId, quantity: line.quantity, discount: line.discount }));
}

/** The items with one more: a product already in the cart adds 1; a service too, if at the same price. */
export function itemsWithHit(lines: readonly SaleItemLine[], hit: SearchHit, size: AnimalSize): SaleItemInput[] {
  const items = cartItemsOf(lines);
  const index = lines.findIndex((line) => line.kind === hit.kind && line.refId === hit.refId && (hit.kind === 'product' || line.price === hit.price));
  if (index >= 0) items[index] = { ...items[index]!, quantity: items[index]!.quantity + 1 };
  else items.push({ kind: hit.kind, refId: hit.refId, quantity: 1, discount: 0, ...(hit.kind === 'service' && { size }) });
  return items;
}

/** Typed quantity, an integer between 1 and 999. */
export function cartQuantity(quantity: number): number {
  return Math.min(Math.max(1, Math.trunc(quantity) || 1), 999);
}

/** Discount typed in reais, in cents (never negative). */
export function cartDiscount(discountAmount: number): number {
  return Math.max(0, Math.round((Number(discountAmount) || 0) * 100));
}

/** The items with the line `key` edited. */
export function itemsEdited(lines: readonly SaleItemLine[], key: string, quantity: number, discount: number): SaleItemInput[] {
  return cartItemsOf(lines).map((item, index) => (String(index) === key ? { ...item, quantity, discount } : item));
}

/** The items without the line `key`. */
export function itemsWithout(lines: readonly SaleItemLine[], key: string): SaleItemInput[] {
  return cartItemsOf(lines).filter((_, index) => String(index) !== key);
}

/** The result of the search for `query`: products (exact barcode first) and counter services. */
export function searchResultsOf(query: string, items: readonly PosProductHit[], services: readonly Service[], size: AnimalSize): SearchHit[] {
  if (query.length < MIN_SEARCH) return [];
  const wanted = plain(query);
  const counter = services.filter((service) => isCounterService(service) && plain(service.name).includes(wanted)).map((service) => serviceHitOf(service, size));
  const products = [...items].sort((a, b) => Number(b.ean === query) - Number(a.ean === query)).map(productHitOf);
  return [...products, ...counter];
}

/** The search result with the services at another size's price (products stay as they are). */
export function resultsResized(results: readonly SearchHit[], services: readonly Service[], size: AnimalSize): SearchHit[] {
  return results.map((hit) => {
    const service = hit.kind === 'service' ? services.find((candidate) => candidate.id === hit.refId) : undefined;
    return service ? serviceHitOf(service, size) : hit;
  });
}

/** The new lines, reusing the equal old ones (same identity on screen: the view does not redraw them). */
export function reuseLines(before: readonly SaleItemLine[], after: SaleItemLine[]): SaleItemLine[] {
  const old = new Map(before.map((line) => [line.key, line]));
  return after.map((line) => {
    const previous = old.get(line.key);
    if (!previous) return line;
    const same = (Object.keys(line) as (keyof SaleItemLine)[]).every((field) => previous[field] === line[field]);
    return same ? previous : line;
  });
}
