/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { Sequence, Table } from 'wdc-persistence-sql';

/** The `stock_movements` table. */
export class EnStockMovement extends Table {
  static readonly EN_STOCK_MOVEMENT = new EnStockMovement();

  constructor(alias?: string) {
    super('stock_movements', alias);
  }

  readonly ID = this.column<number>('id', { primaryKey: true });
  /** No foreign key: the product may be deleted. */
  readonly PRODUCT_ID = this.column<number>('product_id');
  readonly UNIT_ID = this.column<number>('unit_id');
  readonly KIND = this.column<string>('kind');
  readonly QUANTITY = this.column<number>('quantity');
  /** `timestamp(0)`, written as `YYYY-MM-DDTHH:MM`. */
  readonly AT = this.column<string>('at');
  readonly USER_ID = this.column<number>('user_id');
}

/** The table, without alias (writes). */
export const EN_STOCK_MOVEMENT = EnStockMovement.EN_STOCK_MOVEMENT;

/** The key's sequence. */
export const SQ_STOCK_MOVEMENT = new Sequence('stock_movements_id_seq');
