/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { Table } from 'wdc-persistence-sql';

/** The `purchase_order_items` child table (owned by the purchase order). */
export class EnPurchaseOrderItem extends Table {
  static readonly EN_PURCHASE_ORDER_ITEM = new EnPurchaseOrderItem();

  constructor(alias?: string) {
    super('purchase_order_items', alias);
  }

  readonly ORDER_ID = this.column<number>('order_id', { primaryKey: true });
  readonly POS = this.column<number>('pos', { primaryKey: true });
  /** No foreign key (see the schema). */
  readonly PRODUCT_ID = this.column<number>('product_id');
  readonly QUANTITY = this.column<number>('quantity');
  /** Unit cost, in cents. */
  readonly COST = this.column<number>('cost');
}

/** The table, without alias (writes). */
export const EN_PURCHASE_ORDER_ITEM = EnPurchaseOrderItem.EN_PURCHASE_ORDER_ITEM;
