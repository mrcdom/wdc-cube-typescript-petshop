/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The criteria of the `species` collection over the in-memory table.
 */
import type { QueryMapping, Row } from './query-mapping';

export const species: QueryMapping<'species'> = (t) => (b) => b.addCriterion('speciesId', (r: Row<'species'>) => r.id).addCriterion('name', t('name'));
