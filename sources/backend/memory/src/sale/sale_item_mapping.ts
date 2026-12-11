/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of a sale's items (child table `sale_items`, owned by the sale: no repository of its own; read through
 * the sale's projection, written by `SaleRepositoryImpl` in cascade).
 */
import { SaleItem, type ChildRow } from 'petshop-backend-domain';
import { MemoryOrder, MemoryQueryBuilder, type MemoryQuery, type SortKey } from 'wdc-framework-memory';
import { MemoryScope } from '../base/memory_scope';
import { SaleRepositoryImpl } from './sale_repository_impl';

export class SaleItemMapping {
  static readonly QUERY: MemoryQuery<SaleItem, ChildRow> = new MemoryQueryBuilder<SaleItem, ChildRow>()
    .setBeanFactory(() => new SaleItem())
    .setTable(MemoryScope.source((db) => db.child('sale_items')))
    .setOrdering(() => SaleItemMapping.orderingOf())
    .addI32(
      'position',
      (b) => b.position,
      (b, v) => (b.position = v),
      (r) => r['pos'] as number,
    )
    .addEnm(
      'kind',
      (b) => b.kind,
      (b, v) => (b.kind = v),
      (r) => r['kind'] as NonNullable<SaleItem['kind']>,
      'product',
    )
    .addI64(
      'refId',
      (b) => b.refId,
      (b, v) => (b.refId = v),
      (r) => r['refId'] as number,
    )
    .addI32(
      'quantity',
      (b) => b.quantity,
      (b, v) => (b.quantity = v),
      (r) => r['quantity'] as number,
    )
    .addI32(
      'price',
      (b) => b.price,
      (b, v) => (b.price = v),
      (r) => r['price'] as number,
    )
    .addI32(
      'discount',
      (b) => b.discount,
      (b, v) => (b.discount = v),
      (r) => r['discount'] as number,
    )
    .lazy((qb) => {
      qb.addBeanField(
        'sale',
        (b) => b.sale,
        (b, v) => (b.sale = v),
        SaleRepositoryImpl.QUERY,
        { parent: (r) => r['saleId'], child: (r) => r.id },
        (key) => key.addI64('id', (r) => r['saleId'] as number),
      );
    })
    .build();

  /** The list order. */
  static orderingOf(): SortKey<ChildRow>[] {
    return [MemoryOrder.asc((r) => r['pos'])];
  }
}
