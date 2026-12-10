/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Os critérios da coleção `atendimentos` sobre a tabela em memória.
 */
import type { QueryMapping, Row } from './query-mapping';

export const atendimentos: QueryMapping<'atendimentos'> = () => (b) =>
  b
    .addCriterion('visitId', (r: Row<'atendimentos'>) => r.id)
    .addCriterion('unitId', (r: Row<'atendimentos'>) => r.unitId)
    .addCriterion('petId', (r: Row<'atendimentos'>) => r.petId)
    .addCriterion('professionalId', (r: Row<'atendimentos'>) => r.professionalId)
    .addCriterion('status', (r: Row<'atendimentos'>) => r.status)
    .addCriterion('start', (r: Row<'atendimentos'>) => r.start);
