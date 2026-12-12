/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { Table } from 'wdc-persistence-sql';

/** The `sale_payments` child table (owned by the sale). */
export class EnSalePayment extends Table {
  static readonly EN_SALE_PAYMENT = new EnSalePayment();

  constructor(alias?: string) {
    super('sale_payments', alias);
  }

  readonly SALE_ID = this.column<number>('sale_id', { primaryKey: true });
  readonly POS = this.column<number>('pos', { primaryKey: true });
  readonly METHOD = this.column<string>('method');
  readonly AMOUNT = this.column<number>('amount');
  readonly INSTALLMENTS = this.column<number>('installments');
}

/** The table, without alias (writes). */
export const EN_SALE_PAYMENT = EnSalePayment.EN_SALE_PAYMENT;
