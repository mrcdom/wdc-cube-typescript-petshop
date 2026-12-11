/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of the `vaccines` collection: the record fields and the criteria.
 */
import type { CollectionDef } from './collection-def';

export const vaccines: CollectionDef = {
  fields: ['id:id', 'petId:ref', 'name:text', 'date:date', 'batch:text', 'next:date'],
  criteria: { vaccineId: 'id', petId: 'petId', date: 'date', next: 'next' },
};
