/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { Sequence, Table } from 'wdc-framework-sql';

/** The `categories` table. */
export class EnCategory extends Table {
  static readonly EN_CATEGORY = new EnCategory();

  constructor(alias?: string) {
    super('categories', alias);
  }

  readonly ID = this.column<number>('id', { primaryKey: true });
  readonly PARENT_ID = this.column<number>('parent_id');
  readonly NAME = this.column<string>('name');
  readonly NAME_PT = this.column<string>('name_pt');
  readonly NAME_IT = this.column<string>('name_it');
}

/** The table, without alias (writes). */
export const EN_CATEGORY = EnCategory.EN_CATEGORY;

/** The key's sequence. */
export const SQ_CATEGORY = new Sequence('categories_id_seq');
