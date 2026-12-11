/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Os critérios da coleção `visits` sobre a tabela em memória.
 */
import type { QueryMapping, Row } from './query-mapping';

export const visits: QueryMapping<'visits'> = () => (b) =>
  b
    .addCriterion('visitId', (r: Row<'visits'>) => r.id)
    .addCriterion('unitId', (r: Row<'visits'>) => r.unitId)
    .addCriterion('petId', (r: Row<'visits'>) => r.petId)
    .addCriterion('professionalId', (r: Row<'visits'>) => r.professionalId)
    .addCriterion('status', (r: Row<'visits'>) => r.status)
    .addCriterion('start', (r: Row<'visits'>) => r.start);
