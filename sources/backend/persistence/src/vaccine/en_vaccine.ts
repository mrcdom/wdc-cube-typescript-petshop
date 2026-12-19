/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { Sequence, Table } from 'wdc-persistence-sql';

/** The `vaccines` table. */
export class EnVaccine extends Table {
  static readonly EN_VACCINE = new EnVaccine();

  constructor(alias?: string) {
    super('vaccines', alias);
  }

  readonly ID = this.column<number>('id', { primaryKey: true });
  readonly PET_ID = this.column<number>('pet_id');
  readonly NAME = this.column<string>('name');
  readonly NAME_PT = this.column<string | null>('name_pt');
  readonly NAME_IT = this.column<string | null>('name_it');
  readonly DATE = this.column<string>('date');
  readonly BATCH = this.column<string>('batch');
  readonly NEXT = this.column<string | null>('next');
}

/** The table, without alias (writes). */
export const EN_VACCINE = EnVaccine.EN_VACCINE;

/** The key's sequence. */
export const SQ_VACCINE = new Sequence('vaccines_id_seq');
