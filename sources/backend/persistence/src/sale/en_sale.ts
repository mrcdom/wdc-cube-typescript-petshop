/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { Sequence, Table } from 'wdc-persistence-sql';

/** The `sales` table. */
export class EnSale extends Table {
  static readonly EN_SALE = new EnSale();

  constructor(alias?: string) {
    super('sales', alias);
  }

  readonly ID = this.column<number>('id', { primaryKey: true });
  readonly UNIT_ID = this.column<number>('unit_id');
  readonly CASH_ID = this.column<number | null>('cash_id');
  readonly SELLER_ID = this.column<number>('seller_id');
  readonly CUSTOMER_ID = this.column<number | null>('customer_id');
  readonly STATUS = this.column<string>('status');
  readonly TOTAL = this.column<number>('total');
  /** `timestamp(0)`, written as `YYYY-MM-DDTHH:MM`. */
  readonly AT = this.column<string>('at');
}

/** The table, without alias (writes). */
export const EN_SALE = EnSale.EN_SALE;

/** The key's sequence. */
export const SQ_SALE = new Sequence('sales_id_seq');
