/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of the `medical_notes` collection: the record fields (the seed loading's layout).
 */
import type { CollectionDef } from './collection-def';

export const medical_notes: CollectionDef = {
  fields: ['id:id', 'petId:ref', 'date:ts', 'vetId:ref', 'html:text', 'attachmentIds:json'],
  // converted (XxxRepositoryImpl): the layout only feeds the seed loading
  criteria: {},
};
