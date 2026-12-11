/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * O mapeamento da coleção `species`: os campos do registro e os critérios.
 */
import type { CollectionDef } from './collection-def';

export const species: CollectionDef = {
  fields: ['id:key', 'name:text'],
  criteria: { speciesId: 'id', name: 'name' },
};
