/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of the `categories` collection: the record fields (the seed loading's layout) and the stored sort keys
 * and search texts of the name (in each language).
 */
import type { CollectionDef } from './collection-def';

export const categories: CollectionDef = {
  fields: ['id:id', 'parentId:ref', 'name:text', 'attributes:child', 'relations:child'],
  children: { attributes: ['name:text'], relations: ['kind:text', 'targetId:ref'] },
  collated: { name: ['sort', 'search'] },
};
