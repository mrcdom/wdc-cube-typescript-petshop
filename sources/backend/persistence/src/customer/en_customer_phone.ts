/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { Table } from 'wdc-persistence-sql';

/** The `customer_phones` child table (owned by the customer). */
export class EnCustomerPhone extends Table {
  static readonly EN_CUSTOMER_PHONE = new EnCustomerPhone();

  constructor(alias?: string) {
    super('customer_phones', alias);
  }

  readonly CUSTOMER_ID = this.column<number>('customer_id', { primaryKey: true });
  readonly POS = this.column<number>('pos', { primaryKey: true });
  readonly PHONE = this.column<string>('phone');
}

/** The table, without alias (writes). */
export const EN_CUSTOMER_PHONE = EnCustomerPhone.EN_CUSTOMER_PHONE;
