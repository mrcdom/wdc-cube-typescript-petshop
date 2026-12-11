/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Os critérios da coleção `cash_registers` sobre a tabela em memória.
 */
import type { QueryMapping, Row } from './query-mapping';

export const cash_registers: QueryMapping<'cash_registers'> = () => (b) =>
  b
    .addCriterion('cashId', (r: Row<'cash_registers'>) => r.id)
    .addCriterion('unitId', (r: Row<'cash_registers'>) => r.unitId)
    .addCriterion('date', (r: Row<'cash_registers'>) => r.date);
