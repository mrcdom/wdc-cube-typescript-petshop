/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { Table } from 'wdc-persistence-sql';

/** The `sale_items` child table (owned by the sale). */
export class EnSaleItem extends Table {
  static readonly EN_SALE_ITEM = new EnSaleItem();

  constructor(alias?: string) {
    super('sale_items', alias);
  }

  readonly SALE_ID = this.column<number>('sale_id', { primaryKey: true });
  readonly POS = this.column<number>('pos', { primaryKey: true });
  readonly KIND = this.column<string>('kind');
  readonly REF_ID = this.column<number>('ref_id');
  readonly QUANTITY = this.column<number>('quantity');
  readonly PRICE = this.column<number>('price');
  readonly DISCOUNT = this.column<number>('discount');
}

/** The table, without alias (writes). */
export const EN_SALE_ITEM = EnSaleItem.EN_SALE_ITEM;
