/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of the `categories` collection: the record fields (the seed loading's layout).
 */
import type { CollectionDef } from './collection-def';

export const categories: CollectionDef = {
  fields: ['id:id', 'parentId:ref', 'name:text', 'attributes:child', 'relations:child'],
  children: { attributes: ['name:text'], relations: ['kind:text', 'targetId:ref'] },
  // converted (XxxRepositoryImpl): the layout only feeds the seed loading
  criteria: {},
};
