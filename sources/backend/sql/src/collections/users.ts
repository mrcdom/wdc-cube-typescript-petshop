/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of the `users` collection: the record fields and the criteria.
 */
import type { CollectionDef } from './collection-def';

export const users: CollectionDef = {
  fields: ['id:id', 'name:text', 'login:text', 'profile:text', 'unitIds:child', 'initials:text', 'hue:int'],
  children: { unitIds: ['unitId:ref'] },
  criteria: { userId: 'id', login: 'login', profile: 'profile', unitId: 'anyItem:unitIds' },
};
