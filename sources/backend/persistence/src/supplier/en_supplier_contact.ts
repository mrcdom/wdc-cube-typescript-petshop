/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { Table } from 'wdc-persistence-sql';

/** The `supplier_contacts` child table (owned by the supplier). */
export class EnSupplierContact extends Table {
  static readonly EN_SUPPLIER_CONTACT = new EnSupplierContact();

  constructor(alias?: string) {
    super('supplier_contacts', alias);
  }

  readonly SUPPLIER_ID = this.column<number>('supplier_id', { primaryKey: true });
  readonly POS = this.column<number>('pos', { primaryKey: true });
  readonly NAME = this.column<string>('name');
  readonly PHONE = this.column<string>('phone');
  readonly EMAIL = this.column<string>('email');
}

/** The table, without alias (writes). */
export const EN_SUPPLIER_CONTACT = EnSupplierContact.EN_SUPPLIER_CONTACT;
