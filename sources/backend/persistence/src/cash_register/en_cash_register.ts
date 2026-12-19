/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { Sequence, Table } from 'wdc-persistence-sql';

/** The `cash_registers` table. */
export class EnCashRegister extends Table {
  static readonly EN_CASH_REGISTER = new EnCashRegister();

  constructor(alias?: string) {
    super('cash_registers', alias);
  }

  readonly ID = this.column<number>('id', { primaryKey: true });
  readonly UNIT_ID = this.column<number>('unit_id');
  /** `date`, written as `YYYY-MM-DD`. */
  readonly DATE = this.column<string>('date');
  readonly OPENING = this.column<number>('opening');
  /** `null` while open. */
  readonly CLOSING = this.column<number | null>('closing');
  /** `null` while open. */
  readonly DIFFERENCE = this.column<number | null>('difference');
}

/** The table, without alias (writes). */
export const EN_CASH_REGISTER = EnCashRegister.EN_CASH_REGISTER;

/** The key's sequence. */
export const SQ_CASH_REGISTER = new Sequence('cash_registers_id_seq');
