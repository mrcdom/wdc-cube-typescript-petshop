/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { Sequence, Table } from 'wdc-persistence-sql';

/** The `visits` table. */
export class EnVisit extends Table {
  static readonly EN_VISIT = new EnVisit();

  constructor(alias?: string) {
    super('visits', alias);
  }

  readonly ID = this.column<number>('id', { primaryKey: true });
  readonly UNIT_ID = this.column<number>('unit_id');
  readonly PET_ID = this.column<number>('pet_id');
  readonly PROFESSIONAL_ID = this.column<number>('professional_id');
  /** `timestamp(0)`, written as `YYYY-MM-DDTHH:MM`. */
  readonly START = this.column<string>('start');
  /** `timestamp(0)`, written as `YYYY-MM-DDTHH:MM`. */
  readonly END = this.column<string>('end');
  readonly STATUS = this.column<string>('status');
  readonly NOTES = this.column<string>('notes');
  readonly NOTES_PT = this.column<string | null>('notes_pt');
  readonly NOTES_IT = this.column<string | null>('notes_it');
}

/** The table, without alias (writes). */
export const EN_VISIT = EnVisit.EN_VISIT;

/** The key's sequence. */
export const SQ_VISIT = new Sequence('visits_id_seq');
