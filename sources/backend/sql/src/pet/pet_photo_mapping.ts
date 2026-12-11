/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of a pet's photos (child table `pet_photos`, owned by the pet: no repository of its own; read through
 * the pet's projection, written by `PetRepositoryImpl` in cascade).
 */
import { PetPhoto } from 'petshop-backend-domain';
import { JsonQueryBuilder, type JsonQuery, type SortField } from 'wdc-framework-sql';
import { FileRecordRepositoryImpl } from '../file_record/file_record_repository_impl';
import { EN_PET_PHOTO, type EnPetPhoto } from './en_pet_photo';
import { PetRepositoryImpl } from './pet_repository_impl';

export class PetPhotoMapping {
  static readonly QUERY: JsonQuery<PetPhoto, EnPetPhoto> = new JsonQueryBuilder<PetPhoto, EnPetPhoto>()
    .setAlias('pph')
    .setBeanFactory(() => new PetPhoto())
    .setTableFactory((alias) => EN_PET_PHOTO.as(alias))
    .setOrdering((t) => PetPhotoMapping.orderingOf(t))
    .addI32(
      'position',
      (b) => b.position,
      (b, v) => (b.position = v),
      (t) => t.POS,
    )
    .lazy((qb) => {
      qb.addBeanField(
        'pet',
        (b) => b.pet,
        (b, v) => (b.pet = v),
        PetRepositoryImpl.QUERY,
        (cq) => cq.where(cq.getChildTable().ID.eq(cq.getSuperTable().PET_ID)),
        (key) => key.addI64('id', (t) => t.PET_ID),
      );
      qb.addBeanField(
        'file',
        (b) => b.file,
        (b, v) => (b.file = v),
        FileRecordRepositoryImpl.QUERY,
        (cq) => cq.where(cq.getChildTable().ID.eq(cq.getSuperTable().FILE_ID)),
        (key) => key.addI64('id', (t) => t.FILE_ID),
      );
    })
    .build();

  /** The list order. */
  static orderingOf(t: EnPetPhoto): SortField[] {
    return [t.POS.asc()];
  }
}
