/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of the `suppliers` collection: the record fields (the seed loading's layout).
 */
import type { CollectionDef } from './collection-def';

export const suppliers: CollectionDef = {
  fields: ['id:id', 'name:text', 'cnpj:text', 'contacts:child', 'leadDays:int'],
  children: { contacts: ['name:text', 'phone:text', 'email:text'] },
  // converted (XxxRepositoryImpl): the layout only feeds the seed loading
  criteria: {},
};
