/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * O mapeamento da coleção `suppliers`: os campos do registro e os critérios.
 */
import type { CollectionDef } from './collection-def';

export const suppliers: CollectionDef = {
  fields: ['id:id', 'name:text', 'cnpj:text', 'contacts:json', 'leadDays:int'],
  criteria: { supplierId: 'id', name: 'name', cnpj: 'cnpj' },
};
