/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The criteria of the `breeds` collection over the in-memory table.
 */
import type { QueryMapping, Row } from './query-mapping';

export const breeds: QueryMapping<'breeds'> = (t) => (b) =>
  b
    .addCriterion('breedId', (r: Row<'breeds'>) => r.id)
    .addCriterion('speciesId', (r: Row<'breeds'>) => r.speciesId)
    .addCriterion('group', t('group'))
    .addCriterion('name', t('name'));
