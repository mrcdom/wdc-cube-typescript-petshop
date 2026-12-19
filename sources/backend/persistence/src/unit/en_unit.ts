/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { Sequence, Table } from 'wdc-persistence-sql';

/** The `units` table. */
export class EnUnit extends Table {
  static readonly EN_UNIT = new EnUnit();

  constructor(alias?: string) {
    super('units', alias);
  }

  readonly ID = this.column<number>('id', { primaryKey: true });
  readonly NAME = this.column<string>('name');
  readonly CITY = this.column<string>('city');
  readonly STATE = this.column<string>('state');
  readonly LAT = this.column<number>('lat');
  readonly LONG = this.column<number>('long');
  /** `jsonb`: the opening hours per weekday. */
  readonly HOURS = this.column<unknown>('hours');
  /** `jsonb`: the holidays (ISO dates). */
  readonly HOLIDAYS = this.column<unknown>('holidays');
  readonly MONTHLY_GOAL = this.column<number>('monthly_goal');
}

/** The table, without alias (writes). */
export const EN_UNIT = EnUnit.EN_UNIT;

/** The key's sequence. */
export const SQ_UNIT = new Sequence('units_id_seq');
