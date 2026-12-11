/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of the `cash_registers` collection: the record fields and the criteria.
 */
import type { CollectionDef } from './collection-def';

export const cash_registers: CollectionDef = {
  fields: ['id:id', 'unitId:ref', 'date:date', 'opening:int', 'movements:json', 'closing:int', 'difference:int'],
  criteria: { cashId: 'id', unitId: 'unitId', date: 'date' },
};
