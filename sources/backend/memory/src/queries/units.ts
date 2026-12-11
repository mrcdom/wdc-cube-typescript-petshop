/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The criteria of the `units` collection over the in-memory table.
 */
import type { QueryMapping, Row } from './query-mapping';

export const units: QueryMapping<'units'> = () => (b) => b.addCriterion('unitId', (r: Row<'units'>) => r.id);
