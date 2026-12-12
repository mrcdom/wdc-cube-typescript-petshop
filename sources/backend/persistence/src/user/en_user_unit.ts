/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { Table } from 'wdc-persistence-sql';

/** The `user_units` child table (owned by the user). */
export class EnUserUnit extends Table {
  static readonly EN_USER_UNIT = new EnUserUnit();

  constructor(alias?: string) {
    super('user_units', alias);
  }

  readonly USER_ID = this.column<number>('user_id', { primaryKey: true });
  readonly POS = this.column<number>('pos', { primaryKey: true });
  readonly UNIT_ID = this.column<number>('unit_id');
}

/** The table, without alias (writes). */
export const EN_USER_UNIT = EnUserUnit.EN_USER_UNIT;
