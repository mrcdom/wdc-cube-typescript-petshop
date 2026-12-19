/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The products' ordering (`ProductCriteria.orderBy`: `PRODUCT_ORDER_FIELDS` terms): the value each field sorts by — the
 * texts by their stored sort keys in the query's language, `stock` by the criteria's unit's level or the stored
 * totals (`product_stock_sql.ts`) — with the category and the supplier joined on demand (`JsonJoin`), only when the
 * ordering asks for their names.
 */
import { ProductCriteria, productOrderTerms } from 'petshop-backend-domain';
import { JsonJoin, type Field, type QueryContext, type SortField } from 'wdc-persistence-sql';
import { translatedOf } from '../base/translated_columns';
import { EN_CATEGORY } from '../category/en_category';
import { EN_SUPPLIER } from '../supplier/en_supplier';
import type { EnProduct } from './en_product';
import { categorySortOf, nameSortOf } from './product_columns';
import { stockQuantity } from './product_stock_sql';

/** The product's category and supplier, joined where the list orders by their names. */
const CATEGORY = new JsonJoin('category', (t: EnProduct, _ctx, alias) => {
  const c = EN_CATEGORY.as(alias);
  return { table: c, on: c.ID.eq(t.CATEGORY_ID) };
});
const SUPPLIER = new JsonJoin('supplier', (t: EnProduct, _ctx, alias) => {
  const s = EN_SUPPLIER.as(alias);
  return { table: s, on: s.ID.eq(t.SUPPLIER_ID) };
});

/**
 * The requested ordering (`ProductCriteria.orderBy`: `PRODUCT_ORDER_FIELDS` terms, `categoryName:asc,price:desc`),
 * always with the key as tie-breaker; none: by key. The texts by their stored sort keys (`NULL`, an empty text: last
 * ascending), in the query's language; `stock` by the criteria's unit's level (the query's ambient) or the stored
 * totals. The unit's level and the category's and supplier's keys come from joins, made only when the ordering asks
 * for them.
 */
export function productOrdering(t: EnProduct, criteria: unknown, ctx: QueryContext): SortField[] {
  if (!(criteria instanceof ProductCriteria) || !criteria.orderBy) return [t.ID.asc()];
  const fields = productOrderTerms(criteria.orderBy).map(({ field, desc }) => {
    const expr = productSortValue(t, field, ctx);
    return desc ? expr.desc() : expr.asc();
  });
  return [...fields, t.ID.asc()];
}

/** The value a field sorts by. */
export function productSortValue(t: EnProduct, field: string, ctx: QueryContext): Field<unknown> {
  switch (field) {
    case 'sku':
      return t.SKU_SORT;
    case 'name':
      return translatedOf(nameSortOf(t), ctx);
    case 'categoryName':
      return translatedOf(categorySortOf(ctx.join(t, CATEGORY)), ctx);
    case 'supplierName':
      return ctx.join(t, SUPPLIER).NAME_SORT;
    case 'price':
      return t.PRICE;
    case 'cost':
      return t.COST;
    case 'stock':
      return stockQuantity(t, ctx);
    case 'active':
      return t.ACTIVE;
    default:
      return t.ID;
  }
}
