/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { Table } from 'wdc-framework-sql';

/**
 * The `products` table. TEMPORARY: only the columns the read mapping of the converted subjects needs (`ProductMapping`);
 * the catalog subject completes it when it converts (plan-repositories, phase 2).
 */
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
  readonly CATEGORY_ID = this.column<number>('category_id');
  readonly PRICE = this.column<number>('price');
  readonly COST = this.column<number>('cost');
  readonly SUPPLIER_ID = this.column<number>('supplier_id');
  readonly ACTIVE = this.column<boolean>('active');
}

/** The table, without alias. */
export const EN_PRODUCT = EnProduct.EN_PRODUCT;
