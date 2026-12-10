/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Os critérios da coleção `estoque` sobre a tabela em memória.
 */
import type { QueryMapping, Row } from './query-mapping';

export const estoque: QueryMapping<'estoque'> = () => (b) =>
  b
    .addCriterion('productId', (r: Row<'estoque'>) => r.productId)
    .addCriterion('unitId', (r: Row<'estoque'>) => r.unitId)
    .addCriterion('quantity', (r: Row<'estoque'>) => r.quantity);
