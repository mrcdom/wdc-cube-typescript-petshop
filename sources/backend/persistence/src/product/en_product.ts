/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { Sequence, Table } from 'wdc-persistence-sql';

/** The `products` table. */
export class EnProduct extends Table {
  static readonly EN_PRODUCT = new EnProduct();

  constructor(alias?: string) {
    super('products', alias);
  }

  readonly ID = this.column<number>('id', { primaryKey: true });
  readonly SKU = this.column<string>('sku');
  readonly EAN = this.column<string>('ean');
  readonly NAME = this.column<string>('name');
  readonly NAME_PT = this.column<string>('name_pt');
  readonly NAME_IT = this.column<string>('name_it');
  readonly LINE = this.column<string>('line');
  readonly LINE_PT = this.column<string>('line_pt');
  readonly LINE_IT = this.column<string>('line_it');
  readonly CATEGORY_ID = this.column<number>('category_id');
  /** `jsonb`: the tags (a list of codes). */
  readonly TAGS = this.column<unknown>('tags');
  readonly PRICE = this.column<number>('price');
  readonly COST = this.column<number>('cost');
  readonly SUPPLIER_ID = this.column<number>('supplier_id');
  readonly ACTIVE = this.column<boolean>('active');
  /** Stored, derived: the sort keys and search texts of the name (each language), the SKU and the EAN (`collated.ts`). */
  readonly NAME_SORT = this.column<string>('name_sort');
  readonly NAME_PT_SORT = this.column<string>('name_pt_sort');
  readonly NAME_IT_SORT = this.column<string>('name_it_sort');
  readonly NAME_SEARCH = this.column<string>('name_search');
  readonly NAME_PT_SEARCH = this.column<string>('name_pt_search');
  readonly NAME_IT_SEARCH = this.column<string>('name_it_search');
  readonly SKU_SORT = this.column<string>('sku_sort');
  readonly SKU_SEARCH = this.column<string>('sku_search');
  readonly EAN_SEARCH = this.column<string>('ean_search');
  /** Stored, derived: the sums of the quantities and of the minimums of every unit's levels (`stock_totals.ts`). */
  readonly STOCK_TOTAL = this.column<number>('stock_total');
  readonly MINIMUM_TOTAL = this.column<number>('minimum_total');
}

/** The table, without alias (writes). */
export const EN_PRODUCT = EnProduct.EN_PRODUCT;

/** The key's sequence. */
export const SQ_PRODUCT = new Sequence('products_id_seq');
