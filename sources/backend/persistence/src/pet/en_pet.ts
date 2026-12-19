/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { Sequence, Table } from 'wdc-persistence-sql';

/** The `pets` table. */
export class EnPet extends Table {
  static readonly EN_PET = new EnPet();

  constructor(alias?: string) {
    super('pets', alias);
  }

  readonly ID = this.column<number>('id', { primaryKey: true });
  readonly CUSTOMER_ID = this.column<number>('customer_id');
  readonly NAME = this.column<string>('name');
  readonly SPECIES_ID = this.column<string>('species_id');
  readonly BREED_ID = this.column<number | null>('breed_id');
  readonly SIZE = this.column<string>('size');
  readonly SEX = this.column<string>('sex');
  readonly COAT = this.column<string>('coat');
  readonly COAT_PT = this.column<string | null>('coat_pt');
  readonly COAT_IT = this.column<string | null>('coat_it');
  /** `date`, written as `YYYY-MM-DD`. */
  readonly BIRTH = this.column<string | null>('birth');
  readonly NEUTERED = this.column<boolean>('neutered');
  readonly MAIN_PHOTO_ID = this.column<number | null>('main_photo_id');
  readonly FATHER_ID = this.column<number | null>('father_id');
  readonly MOTHER_ID = this.column<number | null>('mother_id');
  readonly ALLERGIES = this.column<string>('allergies');
  readonly ALLERGIES_PT = this.column<string | null>('allergies_pt');
  readonly ALLERGIES_IT = this.column<string | null>('allergies_it');
}

/** The table, without alias (writes). */
export const EN_PET = EnPet.EN_PET;

/** The key's sequence. */
export const SQ_PET = new Sequence('pets_id_seq');
