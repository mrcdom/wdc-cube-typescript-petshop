/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The criteria of the `pets` collection over the in-memory table.
 */
import type { QueryMapping, Row } from './query-mapping';

export const pets: QueryMapping<'pets'> = () => (b) =>
  b
    .addCriterion('petId', (r: Row<'pets'>) => r.id)
    .addCriterion('customerId', (r: Row<'pets'>) => r.customerId)
    .addCriterion('speciesId', (r: Row<'pets'>) => r.speciesId)
    .addCriterion('breedId', (r: Row<'pets'>) => r.breedId)
    .addCriterion('name', (r: Row<'pets'>) => r.name)
    .addCriterion('size', (r: Row<'pets'>) => r.size)
    .addCriterion('fatherId', (r: Row<'pets'>) => r.fatherId)
    .addCriterion('motherId', (r: Row<'pets'>) => r.motherId);
