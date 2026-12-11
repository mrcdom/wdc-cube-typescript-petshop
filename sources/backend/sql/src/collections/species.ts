/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of the `species` collection: the record fields (the seed loading's layout).
 */
import type { CollectionDef } from './collection-def';

export const species: CollectionDef = {
  fields: ['id:key', 'name:text'],
  // converted (XxxRepositoryImpl): the layout only feeds the seed loading
  criteria: {},
};
