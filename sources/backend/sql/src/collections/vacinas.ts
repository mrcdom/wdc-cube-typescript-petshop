/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * O mapeamento da coleção `vacinas`: os campos do registro e os critérios.
 */
import type { CollectionDef } from './collection-def';

export const vacinas: CollectionDef = {
  fields: ['id:id', 'petId:ref', 'name:text', 'date:date', 'batch:text', 'next:date'],
  criteria: { vaccineId: 'id', petId: 'petId', date: 'date', next: 'next' },
};
