/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Os critérios da coleção `vaccines` sobre a tabela em memória.
 */
import type { QueryMapping, Row } from './query-mapping';

export const vaccines: QueryMapping<'vaccines'> = () => (b) =>
  b
    .addCriterion('vaccineId', (r: Row<'vaccines'>) => r.id)
    .addCriterion('petId', (r: Row<'vaccines'>) => r.petId)
    .addCriterion('date', (r: Row<'vaccines'>) => r.date)
    .addCriterion('next', (r: Row<'vaccines'>) => r.next);
