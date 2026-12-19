/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { Table } from 'wdc-persistence-sql';

/**
 * The `category_attributes` child table (owned by the category): a translatable list, one row per position; a
 * language's column is empty where that language's list is shorter.
 */
export class EnCategoryAttribute extends Table {
  static readonly EN_CATEGORY_ATTRIBUTE = new EnCategoryAttribute();

  constructor(alias?: string) {
    super('category_attributes', alias);
  }

  readonly CATEGORY_ID = this.column<number>('category_id', { primaryKey: true });
  readonly POS = this.column<number>('pos', { primaryKey: true });
  readonly NAME = this.column<string | null>('name');
  readonly NAME_PT = this.column<string | null>('name_pt');
  readonly NAME_IT = this.column<string | null>('name_it');
}

/** The table, without alias (writes). */
export const EN_CATEGORY_ATTRIBUTE = EnCategoryAttribute.EN_CATEGORY_ATTRIBUTE;
