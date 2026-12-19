/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { Table } from 'wdc-persistence-sql';

/** The `file_contents` table: an uploaded file's bytes (its record is the row of `files` of the same id). */
export class EnFileContent extends Table {
  static readonly EN_FILE_CONTENT = new EnFileContent();

  constructor(alias?: string) {
    super('file_contents', alias);
  }

  /** The file record's id. */
  readonly ID = this.column<number>('id', { primaryKey: true });
  /** The media type. */
  readonly TYPE = this.column<string>('type');
  /** `bytea`. */
  readonly DATA = this.column<Uint8Array>('data');
}

/** The table, without alias (writes). */
export const EN_FILE_CONTENT = EnFileContent.EN_FILE_CONTENT;
