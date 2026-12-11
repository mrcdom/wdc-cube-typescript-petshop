/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of the `campaigns` collection: the record fields (the seed loading's layout).
 */
import type { CollectionDef } from './collection-def';

export const campaigns: CollectionDef = {
  fields: ['id:id', 'title:text', 'html:text', 'bannerId:ref', 'audienceFilter:text', 'recipientIds:child', 'status:text'],
  children: { recipientIds: ['customerId:ref'] },
};
