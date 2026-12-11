/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of a sale's payments (child table `sale_payments`, owned by the sale: no repository of its own; read
 * through the sale's projection, written by `SaleRepositoryImpl` in cascade).
 */
import { PAYMENT_METHOD_VALUES, SalePayment, type ChildRow } from 'petshop-backend-domain';
import type { PaymentMethod } from 'petshop-shared-api';
import { MemoryOrder, MemoryQueryBuilder, type MemoryQuery, type SortKey } from 'wdc-framework-memory';
import { MemoryScope } from '../base/memory_scope';
import { SaleRepositoryImpl } from './sale_repository_impl';

export class SalePaymentMapping {
  // prettier-ignore
  static readonly QUERY: MemoryQuery<SalePayment, ChildRow> = new MemoryQueryBuilder<SalePayment, ChildRow>()
    .setBeanFactory(() => new SalePayment())
    .setTable((ctx) => ctx.ambient.db.child('sale_payments'))
    .setOrdering(() => SalePaymentMapping.orderingOf())
    .addI32('position',     (r) => r['pos'] as number)
    .addEnm('method',       PAYMENT_METHOD_VALUES, (r) => r['method'] as PaymentMethod)
    .addI32('amount',       (r) => r['amount'] as number)
    .addI32('installments', (r) => r['installments'] as number)
    .lazy((qb) => qb
      .addBeanField('sale', SaleRepositoryImpl, { parent: (r) => r['saleId'], child: (r) => r.id }, (k) => k.addI64('id', (r) => r['saleId'] as number)))
    .build();

  /** The list order. */
  static orderingOf(): SortKey<ChildRow>[] {
    return [MemoryOrder.asc((r) => r['pos'])];
  }
}
