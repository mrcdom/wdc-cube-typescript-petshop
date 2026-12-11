/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { Table } from 'wdc-framework-sql';

/**
 * The `categories` table. TEMPORARY: only the columns the read mapping of the converted subjects needs
 * (`CategoryMapping`); the catalog subject completes it when it converts (plan-repositories, phase 2).
 */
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

/** The table, without alias. */
export const EN_CATEGORY = EnCategory.EN_CATEGORY;
