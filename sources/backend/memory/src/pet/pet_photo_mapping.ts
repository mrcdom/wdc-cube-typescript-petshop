/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of a pet's photos (child table `pet_photos`, owned by the pet: no repository of its own; read through
 * the pet's projection, written by `PetRepositoryImpl` in cascade).
 */
import { PetPhoto, type ChildRow } from 'petshop-backend-domain';
import { MemoryOrder, MemoryQueryBuilder, type MemoryQuery, type SortKey } from 'wdc-framework-memory';
import { MemoryScope } from '../base/memory_scope';
import { FileRecordRepositoryImpl } from '../file_record/file_record_repository_impl';
import { PetRepositoryImpl } from './pet_repository_impl';

export class PetPhotoMapping {
  static readonly QUERY: MemoryQuery<PetPhoto, ChildRow> = new MemoryQueryBuilder<PetPhoto, ChildRow>()
    .setBeanFactory(() => new PetPhoto())
    .setTable(MemoryScope.source((db) => db.child('pet_photos')))
    .setOrdering(() => PetPhotoMapping.orderingOf())
    .addI32(
      'position',
      (b) => b.position,
      (b, v) => (b.position = v),
      (r) => r['pos'] as number,
    )
    .lazy((qb) => {
      qb.addBeanField(
        'pet',
        (b) => b.pet,
        (b, v) => (b.pet = v),
        PetRepositoryImpl.QUERY,
        { parent: (r) => r['petId'], child: (r) => r.id },
        (key) => key.addI64('id', (r) => r['petId'] as number),
      );
      qb.addBeanField(
        'file',
        (b) => b.file,
        (b, v) => (b.file = v),
        FileRecordRepositoryImpl.QUERY,
        { parent: (r) => r['fileId'], child: (r) => r.id },
        (key) => key.addI64('id', (r) => r['fileId'] as number),
      );
    })
    .build();

  /** The list order. */
  static orderingOf(): SortKey<ChildRow>[] {
    return [MemoryOrder.asc((r) => r['pos'])];
  }
}
