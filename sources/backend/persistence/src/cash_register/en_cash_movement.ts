/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { Table } from 'wdc-persistence-sql';

/** The `cash_movements` child table (owned by the cash register); the note is translatable. */
export class EnCashMovement extends Table {
  static readonly EN_CASH_MOVEMENT = new EnCashMovement();

  constructor(alias?: string) {
    super('cash_movements', alias);
  }

  readonly CASH_REGISTER_ID = this.column<number>('cash_register_id', { primaryKey: true });
  readonly POS = this.column<number>('pos', { primaryKey: true });
  readonly KIND = this.column<string>('kind');
  readonly AMOUNT = this.column<number>('amount');
  /** `timestamp(0)`, written as `YYYY-MM-DDTHH:MM`. */
  readonly AT = this.column<string>('at');
  readonly NOTE = this.column<string>('note');
  readonly NOTE_PT = this.column<string | null>('note_pt');
  readonly NOTE_IT = this.column<string | null>('note_it');
}

/** The table, without alias (writes). */
export const EN_CASH_MOVEMENT = EnCashMovement.EN_CASH_MOVEMENT;
