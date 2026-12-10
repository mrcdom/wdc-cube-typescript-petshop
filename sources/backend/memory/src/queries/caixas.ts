/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Os critérios da coleção `caixas` sobre a tabela em memória.
 */
import type { QueryMapping, Row } from './query-mapping';

export const caixas: QueryMapping<'caixas'> = () => (b) =>
  b
    .addCriterion('cashId', (r: Row<'caixas'>) => r.id)
    .addCriterion('unitId', (r: Row<'caixas'>) => r.unitId)
    .addCriterion('date', (r: Row<'caixas'>) => r.date);
