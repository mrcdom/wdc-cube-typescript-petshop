/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of the `species` collection: the record fields and the criteria.
 */
import type { CollectionDef } from './collection-def';

export const species: CollectionDef = {
  fields: ['id:key', 'name:text'],
  criteria: { speciesId: 'id', name: 'name' },
};
