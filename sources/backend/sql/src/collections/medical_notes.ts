/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of the `medical_notes` collection: the record fields and the criteria.
 */
import type { CollectionDef } from './collection-def';

export const medical_notes: CollectionDef = {
  fields: ['id:id', 'petId:ref', 'date:ts', 'vetId:ref', 'html:text', 'attachmentIds:json'],
  criteria: { noteId: 'id', petId: 'petId', vetId: 'vetId', date: 'date' },
};
