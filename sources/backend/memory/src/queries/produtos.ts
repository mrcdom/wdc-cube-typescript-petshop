/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Os critérios da coleção `produtos` sobre a tabela em memória.
 */
import type { QueryMapping, Row } from './query-mapping';

export const produtos: QueryMapping<'produtos'> = (t) => (b) =>
  b
    .addCriterion('productId', (r: Row<'produtos'>) => r.id)
    .addCriterion('categoryId', (r: Row<'produtos'>) => r.categoryId)
    .addCriterion('supplierId', (r: Row<'produtos'>) => r.supplierId)
    .addCriterion('sku', (r: Row<'produtos'>) => r.sku)
    .addCriterion('ean', (r: Row<'produtos'>) => r.ean)
    .addCriterion('name', t('name'))
    .addCriterion('active', (r: Row<'produtos'>) => r.active);
