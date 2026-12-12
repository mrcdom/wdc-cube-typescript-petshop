/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { Sequence, Table } from 'wdc-persistence-sql';

/** The `purchase_orders` table. */
export class EnPurchaseOrder extends Table {
  static readonly EN_PURCHASE_ORDER = new EnPurchaseOrder();

  constructor(alias?: string) {
    super('purchase_orders', alias);
  }

  readonly ID = this.column<number>('id', { primaryKey: true });
  readonly SUPPLIER_ID = this.column<number>('supplier_id');
  readonly UNIT_ID = this.column<number>('unit_id');
  readonly STATUS = this.column<string>('status');
  /** `timestamp(0)`, written as `YYYY-MM-DDTHH:MM`. */
  readonly CREATED_AT = this.column<string>('created_at');
}

/** The table, without alias (writes). */
export const EN_PURCHASE_ORDER = EnPurchaseOrder.EN_PURCHASE_ORDER;

/** The key's sequence. */
export const SQ_PURCHASE_ORDER = new Sequence('purchase_orders_id_seq');
