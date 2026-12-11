/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of the `units` collection: the record fields (the seed loading's layout).
 */
import type { CollectionDef } from './collection-def';

export const units: CollectionDef = {
  fields: ['id:id', 'name:text', 'city:text', 'state:text', 'lat:float', 'long:float', 'hours:json', 'holidays:json', 'monthlyGoal:int'],
  // converted (XxxRepositoryImpl): the layout only feeds the seed loading
  criteria: {},
};
