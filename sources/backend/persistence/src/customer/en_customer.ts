/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { Sequence, Table } from 'wdc-persistence-sql';

/** The `customers` table. */
export class EnCustomer extends Table {
  static readonly EN_CUSTOMER = new EnCustomer();

  constructor(alias?: string) {
    super('customers', alias);
  }

  readonly ID = this.column<number>('id', { primaryKey: true });
  readonly NAME = this.column<string>('name');
  readonly CPF = this.column<string>('cpf');
  readonly EMAIL = this.column<string>('email');
  readonly CEP = this.column<string>('cep');
  readonly ADDRESS = this.column<string>('address');
  readonly REFERRED_BY = this.column<number | null>('referred_by');
  readonly MARKETING = this.column<boolean>('marketing');
  readonly BALANCE = this.column<number>('balance');
  /** `timestamp(0)`, written as `YYYY-MM-DDTHH:MM`. */
  readonly CREATED_AT = this.column<string>('created_at');
  readonly UNIT_ID = this.column<number>('unit_id');
}

/** The table, without alias (writes). */
export const EN_CUSTOMER = EnCustomer.EN_CUSTOMER;

/** The key's sequence. */
export const SQ_CUSTOMER = new Sequence('customers_id_seq');
