/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * O mapeamento da coleção `senhas`: os campos do registro e os critérios.
 */
import type { CollectionDef } from './collection-def';

export const senhas: CollectionDef = {
  fields: ['id:id', 'hash:text'],
  criteria: { userId: 'id' },
};
