/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * O mapeamento da coleção `breeds`: os campos do registro e os critérios.
 */
import type { CollectionDef } from './collection-def';

export const breeds: CollectionDef = {
  fields: ['id:id', 'speciesId:text', 'group:text', 'name:text', 'size:text?'],
  criteria: { breedId: 'id', speciesId: 'speciesId', group: 'group', name: 'name' },
};
