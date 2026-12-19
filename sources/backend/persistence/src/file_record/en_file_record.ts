/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { Sequence, Table } from 'wdc-persistence-sql';

/** The `files` table (the records; the contents are in `file_contents`). */
export class EnFileRecord extends Table {
  static readonly EN_FILE_RECORD = new EnFileRecord();

  constructor(alias?: string) {
    super('files', alias);
  }

  readonly ID = this.column<number>('id', { primaryKey: true });
  readonly NAME = this.column<string>('name');
  readonly TYPE = this.column<string>('type');
  readonly SIZE = this.column<number>('size');
  readonly CREATED_AT = this.column<string>('created_at');
  readonly USER_ID = this.column<number | null>('user_id');
}

/** The table, without alias (writes). */
export const EN_FILE_RECORD = EnFileRecord.EN_FILE_RECORD;

/** The key's sequence. */
export const SQ_FILE_RECORD = new Sequence('files_id_seq');
