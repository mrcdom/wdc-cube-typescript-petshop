/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of a sale's payments (child table `sale_payments`, owned by the sale: no repository of its own; read
 * through the sale's projection, written by `SaleRepositoryImpl` in cascade).
 */
import { SalePayment } from 'petshop-backend-domain';
import { JsonQueryBuilder, type JsonQuery, type SortField } from 'wdc-framework-sql';
import { EN_SALE_PAYMENT, type EnSalePayment } from './en_sale_payment';
import { SaleRepositoryImpl } from './sale_repository_impl';

type PaymentMethod = NonNullable<SalePayment['method']>;

/** The payment methods (the API's `PAYMENT_METHODS`). */
const METHODS: readonly PaymentMethod[] = ['cash', 'pix', 'debit', 'credit', 'on_account'];
const methodOf = (text: string) => METHODS.find((m) => m === text) ?? null;

export class SalePaymentMapping {
  static readonly QUERY: JsonQuery<SalePayment, EnSalePayment> = new JsonQueryBuilder<SalePayment, EnSalePayment>()
    .setAlias('sp')
    .setBeanFactory(() => new SalePayment())
    .setTableFactory((alias) => EN_SALE_PAYMENT.as(alias))
    .setOrdering((t) => SalePaymentMapping.orderingOf(t))
    .addI32(
      'position',
      (b) => b.position,
      (b, v) => (b.position = v),
      (t) => t.POS,
    )
    .addEnm<PaymentMethod>(
      'method',
      (b) => b.method,
      (b, v) => (b.method = v),
      'cash',
      methodOf,
      (t) => t.METHOD,
    )
    .addI32(
      'amount',
      (b) => b.amount,
      (b, v) => (b.amount = v),
      (t) => t.AMOUNT,
    )
    .addI32(
      'installments',
      (b) => b.installments,
      (b, v) => (b.installments = v),
      (t) => t.INSTALLMENTS,
    )
    .lazy((qb) => {
      qb.addBeanField(
        'sale',
        (b) => b.sale,
        (b, v) => (b.sale = v),
        SaleRepositoryImpl.QUERY,
        (cq) => cq.where(cq.getChildTable().ID.eq(cq.getSuperTable().SALE_ID)),
        (key) => key.addI64('id', (t) => t.SALE_ID),
      );
    })
    .build();

  /** The list order. */
  static orderingOf(t: EnSalePayment): SortField[] {
    return [t.POS.asc()];
  }
}
