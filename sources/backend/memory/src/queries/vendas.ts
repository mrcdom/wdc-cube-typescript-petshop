/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Os critérios da coleção `vendas` sobre a tabela em memória.
 */
import type { QueryMapping, Row } from './query-mapping';

export const vendas: QueryMapping<'vendas'> = () => (b) =>
  b
    .addCriterion('saleId', (r: Row<'vendas'>) => r.id)
    .addCriterion('unitId', (r: Row<'vendas'>) => r.unitId)
    .addCriterion('cashId', (r: Row<'vendas'>) => r.cashId)
    .addCriterion('sellerId', (r: Row<'vendas'>) => r.sellerId)
    .addCriterion('customerId', (r: Row<'vendas'>) => r.customerId)
    .addCriterion('status', (r: Row<'vendas'>) => r.status)
    .addCriterion('at', (r: Row<'vendas'>) => r.at);
