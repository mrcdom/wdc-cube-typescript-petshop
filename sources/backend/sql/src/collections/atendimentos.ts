/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * O mapeamento da coleção `atendimentos`: os campos do registro e os critérios.
 */
import type { CollectionDef } from './collection-def';

export const atendimentos: CollectionDef = {
  fields: [
    'id:id', 'unitId:ref', 'petId:ref', 'serviceIds:json', 'professionalId:ref', 'start:ts', 'end:ts', 'status:text', 'notes:text',
    'events:json',
  ],
  criteria: { visitId: 'id', unitId: 'unitId', petId: 'petId', professionalId: 'professionalId', status: 'status', start: 'start' },
};
