/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of the `suppliers` collection: the record fields and the criteria.
 */
import type { CollectionDef } from './collection-def';

export const suppliers: CollectionDef = {
  fields: ['id:id', 'name:text', 'cnpj:text', 'contacts:json', 'leadDays:int'],
  criteria: { supplierId: 'id', name: 'name', cnpj: 'cnpj' },
};
