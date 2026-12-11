/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of a pet's weighings (child table `pet_weights`, owned by the pet: no repository of its own; read
 * through the pet's projection, written by `PetRepositoryImpl` in cascade).
 */
import { PetWeight } from 'petshop-backend-domain';
import { JsonQueryBuilder, type JsonQuery, type SortField } from 'wdc-framework-sql';
import { SqlRepositoryBase } from '../base/sql_repository_base';
import { EN_PET_WEIGHT, type EnPetWeight } from './en_pet_weight';
import { PetRepositoryImpl } from './pet_repository_impl';

export class PetWeightMapping {
  static readonly QUERY: JsonQuery<PetWeight, EnPetWeight> = new JsonQueryBuilder<PetWeight, EnPetWeight>()
    .setAlias('pw')
    .setBeanFactory(() => new PetWeight())
    .setTableFactory((alias) => EN_PET_WEIGHT.as(alias))
    .setOrdering((t) => PetWeightMapping.orderingOf(t))
    .addI32(
      'position',
      (b) => b.position,
      (b, v) => (b.position = v),
      (t) => t.POS,
    )
    .addStr(
      'date',
      (b) => b.date,
      (b, v) => (b.date = v),
      (t) => SqlRepositoryBase.isoDate(t.DATE),
    )
    .addI32(
      'grams',
      (b) => b.grams,
      (b, v) => (b.grams = v),
      (t) => t.GRAMS,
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
    })
    .build();

  /** The list order. */
  static orderingOf(t: EnPetWeight): SortField[] {
    return [t.POS.asc()];
  }
}
