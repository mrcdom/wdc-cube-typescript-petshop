/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of the `cash_registers` collection: the record fields (the seed loading's layout).
 */
import type { CollectionDef } from './collection-def';

export const cash_registers: CollectionDef = {
  fields: ['id:id', 'unitId:ref', 'date:date', 'opening:int', 'movements:child', 'closing:int', 'difference:int'],
  children: { movements: ['kind:text', 'amount:int', 'at:ts', 'note:text'] },
};
