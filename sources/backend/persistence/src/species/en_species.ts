/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { Sequence, Table } from 'wdc-persistence-sql';

/** The `species` table: text key; `pos` (identity) keeps the insertion order. */
export class EnSpecies extends Table {
  static readonly EN_SPECIES = new EnSpecies();

  constructor(alias?: string) {
    super('species', alias);
  }

  readonly ID = this.column<string>('id', { primaryKey: true });
  /** Identity: the insertion order. */
  readonly POS = this.column<number>('pos');
  readonly NAME = this.column<string>('name');
  readonly NAME_PT = this.column<string | null>('name_pt');
  readonly NAME_IT = this.column<string | null>('name_it');
}

/** The table, without alias (writes). */
export const EN_SPECIES = EnSpecies.EN_SPECIES;

/** The sequence of `pos`, the identity: the insertion order. */
export const SQ_SPECIES_POS = new Sequence('species_pos_seq');
