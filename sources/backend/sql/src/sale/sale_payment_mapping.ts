/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of a sale's payments (child table `sale_payments`, owned by the sale: no repository of its own; read
 * through the sale's projection, written by `SaleRepositoryImpl` in cascade).
 */
import { PAYMENT_METHOD_VALUES, SalePayment } from 'petshop-backend-domain';
import { JsonQueryBuilder, type JsonQuery, type SortField } from 'wdc-framework-sql';
import { EN_SALE_PAYMENT, type EnSalePayment } from './en_sale_payment';
import { SaleRepositoryImpl } from './sale_repository_impl';

type PaymentMethod = NonNullable<SalePayment['method']>;

/** The payment methods (the API's `PAYMENT_METHODS`). */
const METHODS: readonly PaymentMethod[] = ['cash', 'pix', 'debit', 'credit', 'on_account'];
const methodOf = (text: string) => METHODS.find((m) => m === text) ?? null;

export class SalePaymentMapping {
  // prettier-ignore
  static readonly QUERY: JsonQuery<SalePayment, EnSalePayment> = new JsonQueryBuilder<SalePayment, EnSalePayment>()
    .setAlias('sp')
    .setBeanFactory(() => new SalePayment())
    .setTableFactory((alias) => EN_SALE_PAYMENT.as(alias))
    .setOrdering((t) => SalePaymentMapping.orderingOf(t))
    .addI32('position',     (t) => t.POS)
    .addEnm('method',       PAYMENT_METHOD_VALUES, (t) => t.METHOD)
    .addI32('amount',       (t) => t.AMOUNT)
    .addI32('installments', (t) => t.INSTALLMENTS)
    .lazy((qb) => qb
      .addBeanField('sale', SaleRepositoryImpl.QUERY, (cq) => cq.child.ID.eq(cq.parent.SALE_ID), SaleRepositoryImpl.applyConditions, (k) => k.addI64('id', (t) => t.SALE_ID)))
    .build();

  /** The list order. */
  static orderingOf(t: EnSalePayment): SortField[] {
    return [t.POS.asc()];
  }
}
