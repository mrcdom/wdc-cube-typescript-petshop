/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * A consulta da lista de produtos como a apresentação a guarda (filtros, página, ordem) e a ação que a leva ao
 * servidor (`ProductQuery`). Usada pela lista, pelo seletor de produto e por quem mais lista produtos.
 */
import { ProductQuery, type PageSize } from 'petshop-shared-api';
import type { NumberRange, SortTerm } from '../../../../domain/index';
import type { StockFilter } from './catalog-format';

/** Filtros, página e ordem da lista de produtos. */
export interface ProductFilters {
  search?: string | undefined;
  category?: number | undefined;
  tags?: readonly string[];
  /** Faixa de preço em reais. */
  price?: NumberRange | undefined;
  /** `ok`, `low`, `out_of_stock` ou `alert` (baixo ou zerado). */
  stock?: StockFilter | undefined;
  /** Só ativos (`true`), só inativos (`false`) ou todos. */
  active?: boolean | undefined;
  /** Página a partir de 0. */
  page: number;
  size: number;
  sort?: readonly SortTerm[];
  /** Unidade do estoque mostrado; sem ela, somado nas unidades. */
  unitId?: number | undefined;
  /** Só os produtos deste fornecedor. */
  supplierId?: number | undefined;
}

/** A ação `GET /products` para os filtros dados. */
export function productQuery(filters: ProductFilters): ProductQuery {
  const action = new ProductQuery()
    .search(filters.search)
    .category(filters.category)
    .tags(filters.tags ?? [])
    .stock(filters.stock)
    .active(filters.active)
    .page(filters.page)
    .size(filters.size as PageSize)
    .sort(filters.sort ?? [])
    .unit(filters.unitId)
    .supplier(filters.supplierId);
  if (filters.price) action.price(filters.price.min, filters.price.max);
  return action;
}
