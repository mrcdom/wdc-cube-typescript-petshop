/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of a sale's payments (child table `sale_payments`, owned by the sale: no repository of its own; read
 * through the sale's projection, written by `SaleRepositoryImpl` in cascade).
 */
import { SalePayment, type ChildRow } from 'petshop-backend-domain';
import type { PaymentMethod } from 'petshop-shared-api';
import { MemoryOrder, MemoryQueryBuilder, type MemoryQuery, type SortKey } from 'wdc-framework-memory';
import { MemoryScope } from '../base/memory_scope';
import { SaleRepositoryImpl } from './sale_repository_impl';

export class SalePaymentMapping {
  static readonly QUERY: MemoryQuery<SalePayment, ChildRow> = new MemoryQueryBuilder<SalePayment, ChildRow>()
    .setBeanFactory(() => new SalePayment())
    .setTable(MemoryScope.source((db) => db.child('sale_payments')))
    .setOrdering(() => SalePaymentMapping.orderingOf())
    .addI32(
      'position',
      (b) => b.position,
      (b, v) => (b.position = v),
      (r) => r['pos'] as number,
    )
    .addEnm(
      'method',
      (b) => b.method,
      (b, v) => (b.method = v),
      (r) => r['method'] as PaymentMethod,
      'cash',
    )
    .addI32(
      'amount',
      (b) => b.amount,
      (b, v) => (b.amount = v),
      (r) => r['amount'] as number,
    )
    .addI32(
      'installments',
      (b) => b.installments,
      (b, v) => (b.installments = v),
      (r) => r['installments'] as number,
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
