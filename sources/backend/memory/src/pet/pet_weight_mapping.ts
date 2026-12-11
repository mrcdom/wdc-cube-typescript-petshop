/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of a pet's weighings (child table `pet_weights`, owned by the pet: no repository of its own; read
 * through the pet's projection, written by `PetRepositoryImpl` in cascade).
 */
import { PetWeight, type ChildRow } from 'petshop-backend-domain';
import { MemoryOrder, MemoryQueryBuilder, type MemoryQuery, type SortKey } from 'wdc-framework-memory';
import { MemoryScope } from '../base/memory_scope';
import { PetRepositoryImpl } from './pet_repository_impl';

export class PetWeightMapping {
  static readonly QUERY: MemoryQuery<PetWeight, ChildRow> = new MemoryQueryBuilder<PetWeight, ChildRow>()
    .setBeanFactory(() => new PetWeight())
    .setTable(MemoryScope.source((db) => db.child('pet_weights')))
    .setOrdering(() => PetWeightMapping.orderingOf())
    .addI32(
      'position',
      (b) => b.position,
      (b, v) => (b.position = v),
      (r) => r['pos'] as number,
    )
    .addDate(
      'date',
      (b) => b.date,
      (b, v) => (b.date = v),
      (r) => r['date'] as string,
    )
    .addI32(
      'grams',
      (b) => b.grams,
      (b, v) => (b.grams = v),
      (r) => r['grams'] as number,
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
    })
    .build();

  /** The list order. */
  static orderingOf(): SortKey<ChildRow>[] {
    return [MemoryOrder.asc((r) => r['pos'])];
  }
}
