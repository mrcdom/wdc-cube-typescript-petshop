/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { Table } from 'wdc-persistence-sql';

/** The `category_relations` child table (owned by the category). */
export class EnCategoryRelation extends Table {
  static readonly EN_CATEGORY_RELATION = new EnCategoryRelation();

  constructor(alias?: string) {
    super('category_relations', alias);
  }

  readonly CATEGORY_ID = this.column<number>('category_id', { primaryKey: true });
  readonly POS = this.column<number>('pos', { primaryKey: true });
  readonly KIND = this.column<string>('kind');
  readonly TARGET_ID = this.column<number>('target_id');
}

/** The table, without alias (writes). */
export const EN_CATEGORY_RELATION = EnCategoryRelation.EN_CATEGORY_RELATION;
