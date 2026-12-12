/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { Table } from 'wdc-persistence-sql';

/** The `pet_photos` child table (owned by the pet). */
export class EnPetPhoto extends Table {
  static readonly EN_PET_PHOTO = new EnPetPhoto();

  constructor(alias?: string) {
    super('pet_photos', alias);
  }

  readonly PET_ID = this.column<number>('pet_id', { primaryKey: true });
  readonly POS = this.column<number>('pos', { primaryKey: true });
  readonly FILE_ID = this.column<number>('file_id');
}

/** The table, without alias (writes). */
export const EN_PET_PHOTO = EnPetPhoto.EN_PET_PHOTO;
