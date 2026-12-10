/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * O mapeamento da coleção `arquivos`: os campos do registro e os critérios.
 */
import type { CollectionDef } from './collection-def';

export const arquivos: CollectionDef = {
  fields: ['id:id', 'name:text', 'type:text', 'size:int', 'createdAt:ts', 'userId:ref'],
  criteria: { fileId: 'id', userId: 'userId' },
};
