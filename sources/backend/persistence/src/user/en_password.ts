/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { Sequence, Table } from 'wdc-persistence-sql';

/** The `passwords` table: a user's changed password (key: the user's id). */
export class EnPassword extends Table {
  static readonly EN_PASSWORD = new EnPassword();

  constructor(alias?: string) {
    super('passwords', alias);
  }

  /** The user's id. */
  readonly ID = this.column<number>('id', { primaryKey: true });
  readonly HASH = this.column<string>('hash');
}

/** The table, without alias (writes). */
export const EN_PASSWORD = EnPassword.EN_PASSWORD;

/** The key's sequence, as migration 1 made it for every table: unused, the key is the user's. */
export const SQ_PASSWORD = new Sequence('passwords_id_seq');
