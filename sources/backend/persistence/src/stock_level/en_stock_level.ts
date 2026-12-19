/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { Table } from 'wdc-persistence-sql';

/** The `stock_levels` table: key product × unit. */
export class EnStockLevel extends Table {
  static readonly EN_STOCK_LEVEL = new EnStockLevel();

  constructor(alias?: string) {
    super('stock_levels', alias);
  }

  readonly PRODUCT_ID = this.column<number>('product_id', { primaryKey: true });
  readonly UNIT_ID = this.column<number>('unit_id', { primaryKey: true });
  readonly QUANTITY = this.column<number>('quantity');
  readonly MINIMUM = this.column<number>('minimum');
  readonly BATCH = this.column<string>('batch');
  /** `date`, written as `YYYY-MM-DD`; `NULL` when none. */
  readonly EXPIRES = this.column<string | null>('expires');
}

/** The table, without alias (writes). */
export const EN_STOCK_LEVEL = EnStockLevel.EN_STOCK_LEVEL;
