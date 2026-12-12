/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { Sequence, Table } from 'wdc-persistence-sql';

/** The `users` table. */
export class EnUser extends Table {
  static readonly EN_USER = new EnUser();

  constructor(alias?: string) {
    super('users', alias);
  }

  readonly ID = this.column<number>('id', { primaryKey: true });
  readonly NAME = this.column<string>('name');
  readonly LOGIN = this.column<string>('login');
  readonly PROFILE = this.column<string>('profile');
  readonly INITIALS = this.column<string>('initials');
  readonly HUE = this.column<number>('hue');
}

/** The table, without alias (writes). */
export const EN_USER = EnUser.EN_USER;

/** The key's sequence. */
export const SQ_USER = new Sequence('users_id_seq');
