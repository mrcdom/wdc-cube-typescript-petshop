/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * O mapeamento da coleção `services`: os campos do registro e os critérios.
 */
import type { CollectionDef } from './collection-def';

export const services: CollectionDef = {
  fields: ['id:id', 'category:text', 'name:text', 'minutes:int', 'prices:json', 'color:text'],
  criteria: { serviceId: 'id', category: 'category' },
};
