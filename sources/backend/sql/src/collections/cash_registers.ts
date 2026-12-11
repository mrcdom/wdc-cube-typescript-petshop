/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * O mapeamento da coleção `cash_registers`: os campos do registro e os critérios.
 */
import type { CollectionDef } from './collection-def';

export const cash_registers: CollectionDef = {
  fields: ['id:id', 'unitId:ref', 'date:date', 'opening:int', 'movements:json', 'closing:int', 'difference:int'],
  criteria: { cashId: 'id', unitId: 'unitId', date: 'date' },
};
