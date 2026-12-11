/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The criteria of the `campaigns` collection over the in-memory table.
 */
import type { QueryMapping, Row } from './query-mapping';

export const campaigns: QueryMapping<'campaigns'> = () => (b) =>
  b
    .addCriterion('campaignId', (r: Row<'campaigns'>) => r.id)
    .addCriterion('status', (r: Row<'campaigns'>) => r.status)
    .addCriterion('bannerId', (r: Row<'campaigns'>) => r.bannerId);
