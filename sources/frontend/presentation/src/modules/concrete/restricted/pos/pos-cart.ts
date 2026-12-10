/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Cálculos puros do PDV: os itens do carrinho como a API os recebe, a busca montada em linhas e a
 * reconciliação das linhas por identidade. Nada aqui muda o scope: o presenter recebe o valor e o põe.
 */
import type { AnimalSize, Service } from '../../../../domain/index';
import type { SaleItemLine } from '../sales/sale-lines';
import type { SaleItemInput } from '../sales/sales.types';
import { isCounterService, plain, productHitOf, type PosProductHit, serviceHitOf, type SearchHit } from './pos-lines';

/** Texto mínimo para buscar. */
export const MIN_SEARCH = 2;

/** Os itens do carrinho, como a API os recebe. */
export function cartItemsOf(lines: readonly SaleItemLine[]): SaleItemInput[] {
  return lines.map((line) => ({ kind: line.kind, refId: line.refId, quantity: line.quantity, discount: line.discount }));
}

/** Os itens com mais um: um produto que já está no carrinho soma 1; o serviço também, se no mesmo preço. */
export function itemsWithHit(lines: readonly SaleItemLine[], hit: SearchHit, size: AnimalSize): SaleItemInput[] {
  const items = cartItemsOf(lines);
  const index = lines.findIndex(
    (line) => line.kind === hit.kind && line.refId === hit.refId && (hit.kind === 'produto' || line.price === hit.price),
  );
  if (index >= 0) items[index] = { ...items[index]!, quantity: items[index]!.quantity + 1 };
  else items.push({ kind: hit.kind, refId: hit.refId, quantity: 1, discount: 0, ...(hit.kind === 'servico' && { size }) });
  return items;
}

/** Quantidade digitada, inteira entre 1 e 999. */
export function cartQuantity(quantity: number): number {
  return Math.min(Math.max(1, Math.trunc(quantity) || 1), 999);
}

/** Desconto digitado em reais, em centavos (nunca negativo). */
export function cartDiscount(discountReais: number): number {
  return Math.max(0, Math.round((Number(discountReais) || 0) * 100));
}

/** Os itens com a linha `key` editada. */
export function itemsEdited(lines: readonly SaleItemLine[], key: string, quantity: number, discount: number): SaleItemInput[] {
  return cartItemsOf(lines).map((item, index) => (String(index) === key ? { ...item, quantity, discount } : item));
}

/** Os itens sem a linha `key`. */
export function itemsWithout(lines: readonly SaleItemLine[], key: string): SaleItemInput[] {
  return cartItemsOf(lines).filter((_, index) => String(index) !== key);
}

/** O resultado da busca de `query`: produtos (código de barras exato primeiro) e serviços de balcão. */
export function searchResultsOf(
  query: string,
  items: readonly PosProductHit[],
  services: readonly Service[],
  size: AnimalSize,
): SearchHit[] {
  if (query.length < MIN_SEARCH) return [];
  const wanted = plain(query);
  const counter = services
    .filter((service) => isCounterService(service) && plain(service.name).includes(wanted))
    .map((service) => serviceHitOf(service, size));
  const products = [...items].sort((a, b) => Number(b.ean === query) - Number(a.ean === query)).map(productHitOf);
  return [...products, ...counter];
}

/** O resultado da busca com os serviços no preço de outro porte (produtos ficam como estão). */
export function resultsResized(results: readonly SearchHit[], services: readonly Service[], size: AnimalSize): SearchHit[] {
  return results.map((hit) => {
    const service = hit.kind === 'servico' ? services.find((candidate) => candidate.id === hit.refId) : undefined;
    return service ? serviceHitOf(service, size) : hit;
  });
}

/** As linhas novas, reaproveitando as antigas iguais (mesma identidade na tela: a view não as redesenha). */
export function reuseLines(before: readonly SaleItemLine[], after: SaleItemLine[]): SaleItemLine[] {
  const old = new Map(before.map((line) => [line.key, line]));
  return after.map((line) => {
    const previous = old.get(line.key);
    if (!previous) return line;
    const same = (Object.keys(line) as (keyof SaleItemLine)[]).every((field) => previous[field] === line[field]);
    return same ? previous : line;
  });
}
