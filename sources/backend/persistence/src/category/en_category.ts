/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { Sequence, Table } from 'wdc-persistence-sql';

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
  /** Stored, derived: the sort keys and search texts of the name, in each language (`collated.ts`). */
  readonly NAME_SORT = this.column<string>('name_sort');
  readonly NAME_PT_SORT = this.column<string>('name_pt_sort');
  readonly NAME_IT_SORT = this.column<string>('name_it_sort');
  readonly NAME_SEARCH = this.column<string>('name_search');
  readonly NAME_PT_SEARCH = this.column<string>('name_pt_search');
  readonly NAME_IT_SEARCH = this.column<string>('name_it_search');
}

/** The table, without alias (writes). */
export const EN_CATEGORY = EnCategory.EN_CATEGORY;

/** The key's sequence. */
export const SQ_CATEGORY = new Sequence('categories_id_seq');
