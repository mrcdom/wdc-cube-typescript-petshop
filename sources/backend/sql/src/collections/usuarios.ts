/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * O mapeamento da coleção `usuarios`: os campos do registro e os critérios.
 */
import type { CollectionDef } from './collection-def';

export const usuarios: CollectionDef = {
  fields: ['id:id', 'name:text', 'login:text', 'profile:text', 'unitIds:json', 'initials:text', 'hue:int'],
  criteria: { userId: 'id', login: 'login', profile: 'profile', unitId: 'anyItem:unitIds' },
};
