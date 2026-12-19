/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { Sequence, Table } from 'wdc-persistence-sql';

/** The `breeds` table. */
export class EnBreed extends Table {
  static readonly EN_BREED = new EnBreed();

  constructor(alias?: string) {
    super('breeds', alias);
  }

  readonly ID = this.column<number>('id', { primaryKey: true });
  readonly SPECIES_ID = this.column<string>('species_id');
  readonly GROUP = this.column<string>('group');
  readonly GROUP_PT = this.column<string | null>('group_pt');
  readonly GROUP_IT = this.column<string | null>('group_it');
  readonly NAME = this.column<string>('name');
  readonly NAME_PT = this.column<string | null>('name_pt');
  readonly NAME_IT = this.column<string | null>('name_it');
  readonly SIZE = this.column<string | null>('size');
}

/** The table, without alias (writes). */
export const EN_BREED = EnBreed.EN_BREED;

/** The key's sequence. */
export const SQ_BREED = new Sequence('breeds_id_seq');
