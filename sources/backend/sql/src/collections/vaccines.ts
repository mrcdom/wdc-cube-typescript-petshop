/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of the `vaccines` collection: the record fields (the seed loading's layout).
 */
import type { CollectionDef } from './collection-def';

export const vaccines: CollectionDef = {
  fields: ['id:id', 'petId:ref', 'name:text', 'date:date', 'batch:text', 'next:date'],
  // converted (XxxRepositoryImpl): the layout only feeds the seed loading
  criteria: {},
};
