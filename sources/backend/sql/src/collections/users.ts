/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of the `users` collection: the record fields (the seed loading's layout).
 */
import type { CollectionDef } from './collection-def';

export const users: CollectionDef = {
  fields: ['id:id', 'name:text', 'login:text', 'profile:text', 'unitIds:child', 'initials:text', 'hue:int'],
  children: { unitIds: ['unitId:ref'] },
  // converted (XxxRepositoryImpl): the layout only feeds the seed loading
  criteria: {},
};
