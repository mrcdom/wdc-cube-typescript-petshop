/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of the `passwords` collection: the record fields (the seed loading's layout).
 */
import type { CollectionDef } from './collection-def';

export const passwords: CollectionDef = {
  fields: ['id:id', 'hash:text'],
  // converted (XxxRepositoryImpl): the layout only feeds the seed loading
  criteria: {},
};
