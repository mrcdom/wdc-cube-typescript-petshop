/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of the `visits` collection: the record fields and the criteria.
 */
import type { CollectionDef } from './collection-def';

export const visits: CollectionDef = {
  fields: ['id:id', 'unitId:ref', 'petId:ref', 'serviceIds:json', 'professionalId:ref', 'start:ts', 'end:ts', 'status:text', 'notes:text', 'events:json'],
  criteria: { visitId: 'id', unitId: 'unitId', petId: 'petId', professionalId: 'professionalId', status: 'status', start: 'start' },
};
