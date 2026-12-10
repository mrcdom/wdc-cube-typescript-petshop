/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * O mapeamento da coleção `prontuario`: os campos do registro e os critérios.
 */
import type { CollectionDef } from './collection-def';

export const prontuario: CollectionDef = {
  fields: ['id:id', 'petId:ref', 'date:ts', 'vetId:ref', 'html:text', 'attachmentIds:json'],
  criteria: { noteId: 'id', petId: 'petId', vetId: 'vetId', date: 'date' },
};
