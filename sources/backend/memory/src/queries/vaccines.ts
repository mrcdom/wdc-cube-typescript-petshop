/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The criteria of the `vaccines` collection over the in-memory table.
 */
import type { QueryMapping, Row } from './query-mapping';

export const vaccines: QueryMapping<'vaccines'> = () => (b) =>
  b
    .addCriterion('vaccineId', (r: Row<'vaccines'>) => r.id)
    .addCriterion('petId', (r: Row<'vaccines'>) => r.petId)
    .addCriterion('date', (r: Row<'vaccines'>) => r.date)
    .addCriterion('next', (r: Row<'vaccines'>) => r.next);
