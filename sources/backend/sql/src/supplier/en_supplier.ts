/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { Sequence, Table } from 'wdc-framework-sql';

/** The `suppliers` table. */
export class EnSupplier extends Table {
  static readonly EN_SUPPLIER = new EnSupplier();

  constructor(alias?: string) {
    super('suppliers', alias);
  }

  readonly ID = this.column<number>('id', { primaryKey: true });
  readonly NAME = this.column<string>('name');
  readonly CNPJ = this.column<string>('cnpj');
  /** `jsonb`: the contacts. */
  readonly CONTACTS = this.column<unknown>('contacts');
  readonly LEAD_DAYS = this.column<number>('lead_days');
}

/** The table, without alias (writes). */
export const EN_SUPPLIER = EnSupplier.EN_SUPPLIER;

/** The key's sequence. */
export const SQ_SUPPLIER = new Sequence('suppliers_id_seq');
