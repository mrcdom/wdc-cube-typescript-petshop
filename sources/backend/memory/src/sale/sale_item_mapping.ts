/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of a sale's items (child table `sale_items`, owned by the sale: no repository of its own; read through
 * the sale's projection, written by `SaleRepositoryImpl` in cascade).
 */
import { SALE_ITEM_KINDS, SaleItem, type ChildRow } from 'petshop-backend-domain';
import { MemoryOrder, MemoryQueryBuilder, type MemoryQuery, type SortKey } from 'wdc-framework-memory';
import { ProductRepositoryImpl } from '../product/product_repository_impl';
import { ServiceRepositoryImpl } from '../service/service_repository_impl';
import { SaleRepositoryImpl } from './sale_repository_impl';

export class SaleItemMapping {
  // prettier-ignore
  static readonly QUERY: MemoryQuery<SaleItem, ChildRow> = new MemoryQueryBuilder<SaleItem, ChildRow>()
    .setBeanFactory(() => new SaleItem())
    .setTable((ctx) => ctx.ambient.db.child('sale_items'))
    .setOrdering(() => SaleItemMapping.orderingOf())
    .addI32('position', (r) => r['pos'] as number)
    .addEnm('kind',     SALE_ITEM_KINDS, (r) => r['kind'] as NonNullable<SaleItem['kind']>)
    .addI64('refId',    (r) => r['refId'] as number)
    .addI32('quantity', (r) => r['quantity'] as number)
    .addI32('price',    (r) => r['price'] as number)
    .addI32('discount', (r) => r['discount'] as number)
    .lazy((qb) => qb
      .addBeanField('sale',    SaleRepositoryImpl.QUERY,    { parent: (r) => r['saleId'], child: (r) => r.id },                                   SaleRepositoryImpl.QUERY.applyConditions, (k) => k.addI64('id', (r) => r['saleId'] as number))
      // the item's product or service, by kind (no key shortcut: `refId` is the key only for the item's kind)
      .addBeanField('product', ProductRepositoryImpl.QUERY, { parent: (r) => (r['kind'] === 'product' ? r['refId'] : null), child: (r) => r.id }, ProductRepositoryImpl.QUERY.applyConditions)
      .addBeanField('service', ServiceRepositoryImpl.QUERY, { parent: (r) => (r['kind'] === 'service' ? r['refId'] : null), child: (r) => r.id }, ServiceRepositoryImpl.QUERY.applyConditions))
    .build();

  /** The list order. */
  static orderingOf(): SortKey<ChildRow>[] {
    return [MemoryOrder.asc((r) => r['pos'])];
  }
}
