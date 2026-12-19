/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { Table } from 'wdc-persistence-sql';

/** The `visit_events` child table (owned by the visit). */
export class EnVisitEvent extends Table {
  static readonly EN_VISIT_EVENT = new EnVisitEvent();

  constructor(alias?: string) {
    super('visit_events', alias);
  }

  readonly VISIT_ID = this.column<number>('visit_id', { primaryKey: true });
  readonly POS = this.column<number>('pos', { primaryKey: true });
  /** `timestamp(0)`, written as `YYYY-MM-DDTHH:MM`. */
  readonly AT = this.column<string>('at');
  readonly STATUS = this.column<string>('status');
  readonly USER_ID = this.column<number>('user_id');
  readonly NOTE = this.column<string>('note');
  readonly NOTE_PT = this.column<string | null>('note_pt');
  readonly NOTE_IT = this.column<string | null>('note_it');
}

/** The table, without alias (writes). */
export const EN_VISIT_EVENT = EnVisitEvent.EN_VISIT_EVENT;
