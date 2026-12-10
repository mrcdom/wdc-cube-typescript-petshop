/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Os critérios da coleção `movimentos` sobre a tabela em memória.
 */
import type { QueryMapping, Row } from './query-mapping';

export const movimentos: QueryMapping<'movimentos'> = () => (b) =>
  b
    .addCriterion('movementId', (r: Row<'movimentos'>) => r.id)
    .addCriterion('productId', (r: Row<'movimentos'>) => r.productId)
    .addCriterion('unitId', (r: Row<'movimentos'>) => r.unitId)
    .addCriterion('kind', (r: Row<'movimentos'>) => r.kind)
    .addCriterion('at', (r: Row<'movimentos'>) => r.at);
