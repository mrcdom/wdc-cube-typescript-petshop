/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { Table } from 'wdc-framework-sql';

/** The `users` table (read by the relations of the converted subjects; the users subject converts in phase 2). */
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
