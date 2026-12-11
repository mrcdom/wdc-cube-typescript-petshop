/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of the `categories` collection: the record fields and the criteria.
 */
import type { CollectionDef } from './collection-def';

export const categories: CollectionDef = {
  fields: ['id:id', 'parentId:ref', 'name:text', 'attributes:child', 'relations:child'],
  children: { attributes: ['name:text'], relations: ['kind:text', 'targetId:ref'] },
  criteria: { categoryId: 'id', parentId: 'parentId' },
};
