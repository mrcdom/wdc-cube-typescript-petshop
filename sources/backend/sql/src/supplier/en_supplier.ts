/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { Table } from 'wdc-framework-sql';

/**
 * The `suppliers` table. TEMPORARY: only the columns the read mapping of the converted subjects needs
 * (`SupplierMapping`); the suppliers subject completes it when it converts (plan-repositories, phase 2).
 */
export class EnSupplier extends Table {
  static readonly EN_SUPPLIER = new EnSupplier();

  constructor(alias?: string) {
    super('suppliers', alias);
  }

  readonly ID = this.column<number>('id', { primaryKey: true });
  readonly NAME = this.column<string>('name');
}

/** The table, without alias. */
export const EN_SUPPLIER = EnSupplier.EN_SUPPLIER;
