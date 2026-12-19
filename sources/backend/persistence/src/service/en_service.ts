/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { Sequence, Table } from 'wdc-persistence-sql';

/** The `services` table. */
export class EnService extends Table {
  static readonly EN_SERVICE = new EnService();

  constructor(alias?: string) {
    super('services', alias);
  }

  readonly ID = this.column<number>('id', { primaryKey: true });
  readonly CATEGORY = this.column<string>('category');
  readonly NAME = this.column<string>('name');
  readonly NAME_PT = this.column<string | null>('name_pt');
  readonly NAME_IT = this.column<string | null>('name_it');
  readonly MINUTES = this.column<number>('minutes');
  /** `jsonb`: the price per size, in cents. */
  readonly PRICES = this.column<unknown>('prices');
  readonly COLOR = this.column<string>('color');
}

/** The table, without alias (writes). */
export const EN_SERVICE = EnService.EN_SERVICE;

/** The key's sequence. */
export const SQ_SERVICE = new Sequence('services_id_seq');
