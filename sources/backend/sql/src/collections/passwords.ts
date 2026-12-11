/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * O mapeamento da coleção `passwords`: os campos do registro e os critérios.
 */
import type { CollectionDef } from './collection-def';

export const passwords: CollectionDef = {
  fields: ['id:id', 'hash:text'],
  criteria: { userId: 'id' },
};
