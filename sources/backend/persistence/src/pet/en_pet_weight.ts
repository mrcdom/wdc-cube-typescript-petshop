/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { Table } from 'wdc-persistence-sql';

/** The `pet_weights` child table (owned by the pet). */
export class EnPetWeight extends Table {
  static readonly EN_PET_WEIGHT = new EnPetWeight();

  constructor(alias?: string) {
    super('pet_weights', alias);
  }

  readonly PET_ID = this.column<number>('pet_id', { primaryKey: true });
  readonly POS = this.column<number>('pos', { primaryKey: true });
  readonly DATE = this.column<string>('date');
  readonly GRAMS = this.column<number>('grams');
}

/** The table, without alias (writes). */
export const EN_PET_WEIGHT = EnPetWeight.EN_PET_WEIGHT;
