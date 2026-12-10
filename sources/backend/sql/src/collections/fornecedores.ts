/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * O mapeamento da coleção `fornecedores`: os campos do registro e os critérios.
 */
import type { CollectionDef } from './collection-def';

export const fornecedores: CollectionDef = {
  fields: ['id:id', 'name:text', 'cnpj:text', 'contacts:json', 'leadDays:int'],
  criteria: { supplierId: 'id', name: 'name', cnpj: 'cnpj' },
};
