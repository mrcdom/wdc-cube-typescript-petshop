/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of the `services` collection: the record fields (the seed loading's layout).
 */
import type { CollectionDef } from './collection-def';

export const services: CollectionDef = {
  fields: ['id:id', 'category:text', 'name:text', 'minutes:int', 'prices:json', 'color:text'],
  // converted (XxxRepositoryImpl): the layout only feeds the seed loading
  criteria: {},
};
