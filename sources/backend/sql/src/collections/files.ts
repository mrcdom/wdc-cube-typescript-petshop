/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of the `files` collection: the record fields (the seed loading's layout).
 */
import type { CollectionDef } from './collection-def';

export const files: CollectionDef = {
  fields: ['id:id', 'name:text', 'type:text', 'size:int', 'createdAt:ts', 'userId:ref'],
  // converted (XxxRepositoryImpl): the layout only feeds the seed loading
  criteria: {},
};
