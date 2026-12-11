/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The criteria of the `services` collection over the in-memory table.
 */
import type { QueryMapping, Row } from './query-mapping';

export const services: QueryMapping<'services'> = () => (b) =>
  b.addCriterion('serviceId', (r: Row<'services'>) => r.id).addCriterion('category', (r: Row<'services'>) => r.category);
