/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The criteria of the `visits` collection over the in-memory table.
 */
import type { QueryMapping, Row } from './query-mapping';

export const visits: QueryMapping<'visits'> = () => (b) =>
  b
    .addCriterion('visitId', (r: Row<'visits'>) => r.id)
    .addCriterion('unitId', (r: Row<'visits'>) => r.unitId)
    .addCriterion('petId', (r: Row<'visits'>) => r.petId)
    .addCriterion('professionalId', (r: Row<'visits'>) => r.professionalId)
    .addCriterion('status', (r: Row<'visits'>) => r.status)
    .addCriterion('start', (r: Row<'visits'>) => r.start);
