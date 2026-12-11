/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * O mapeamento da coleção `medical_notes`: os campos do registro e os critérios.
 */
import type { CollectionDef } from './collection-def';

export const medical_notes: CollectionDef = {
  fields: ['id:id', 'petId:ref', 'date:ts', 'vetId:ref', 'html:text', 'attachmentIds:json'],
  criteria: { noteId: 'id', petId: 'petId', vetId: 'vetId', date: 'date' },
};
