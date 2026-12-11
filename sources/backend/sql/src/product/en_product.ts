/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { Sequence, Table } from 'wdc-framework-sql';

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
}

/** The table, without alias (writes). */
export const EN_PRODUCT = EnProduct.EN_PRODUCT;

/** The key's sequence. */
export const SQ_PRODUCT = new Sequence('products_id_seq');
