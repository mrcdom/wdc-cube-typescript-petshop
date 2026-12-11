/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of the `passwords` collection: the record fields and the criteria.
 */
import type { CollectionDef } from './collection-def';

export const passwords: CollectionDef = {
  fields: ['id:id', 'hash:text'],
  criteria: { userId: 'id' },
};
