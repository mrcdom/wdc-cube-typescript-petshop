/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of the `visits` collection: the record fields and the criteria.
 */
import type { CollectionDef } from './collection-def';

export const visits: CollectionDef = {
  fields: ['id:id', 'unitId:ref', 'petId:ref', 'serviceIds:child', 'professionalId:ref', 'start:ts', 'end:ts', 'status:text', 'notes:text', 'events:child'],
  children: { serviceIds: ['serviceId:ref'], events: ['at:ts', 'status:text', 'userId:ref', 'note:text'] },
  criteria: { visitId: 'id', unitId: 'unitId', petId: 'petId', professionalId: 'professionalId', status: 'status', start: 'start' },
};
