/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * O mapeamento da coleção `categories`: os campos do registro e os critérios.
 */
import type { CollectionDef } from './collection-def';

export const categories: CollectionDef = {
  fields: ['id:id', 'parentId:ref', 'name:text', 'attributes:json', 'relations:json'],
  criteria: { categoryId: 'id', parentId: 'parentId' },
};
