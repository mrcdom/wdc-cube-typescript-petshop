/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Os critérios da coleção `vacinas` sobre a tabela em memória.
 */
import type { QueryMapping, Row } from './query-mapping';

export const vacinas: QueryMapping<'vacinas'> = () => (b) =>
  b
    .addCriterion('vaccineId', (r: Row<'vacinas'>) => r.id)
    .addCriterion('petId', (r: Row<'vacinas'>) => r.petId)
    .addCriterion('date', (r: Row<'vacinas'>) => r.date)
    .addCriterion('next', (r: Row<'vacinas'>) => r.next);
