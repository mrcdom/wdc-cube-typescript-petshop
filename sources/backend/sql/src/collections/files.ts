/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of the `files` collection: the record fields and the criteria.
 */
import type { CollectionDef } from './collection-def';

export const files: CollectionDef = {
  fields: ['id:id', 'name:text', 'type:text', 'size:int', 'createdAt:ts', 'userId:ref'],
  criteria: { fileId: 'id', userId: 'userId' },
};
