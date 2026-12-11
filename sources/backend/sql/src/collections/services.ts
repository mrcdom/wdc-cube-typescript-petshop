/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of the `services` collection: the record fields and the criteria.
 */
import type { CollectionDef } from './collection-def';

export const services: CollectionDef = {
  fields: ['id:id', 'category:text', 'name:text', 'minutes:int', 'prices:json', 'color:text'],
  criteria: { serviceId: 'id', category: 'category' },
};
