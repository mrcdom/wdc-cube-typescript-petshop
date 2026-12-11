/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * O mapeamento da coleção `units`: os campos do registro e os critérios.
 */
import type { CollectionDef } from './collection-def';

export const units: CollectionDef = {
  fields: ['id:id', 'name:text', 'city:text', 'state:text', 'lat:float', 'long:float', 'hours:json', 'holidays:json', 'monthlyGoal:int'],
  criteria: { unitId: 'id' },
};
