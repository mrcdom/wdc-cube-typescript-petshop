/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of the `campaigns` collection: the record fields and the criteria.
 */
import type { CollectionDef } from './collection-def';

export const campaigns: CollectionDef = {
  fields: ['id:id', 'title:text', 'html:text', 'bannerId:ref', 'audienceFilter:text', 'recipientIds:child', 'status:text'],
  children: { recipientIds: ['customerId:ref'] },
  // converted (XxxRepositoryImpl): the layout only feeds the seed loading
  criteria: {},
};
