/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Os critérios da coleção `products` sobre a tabela em memória.
 */
import type { QueryMapping, Row } from './query-mapping';

export const products: QueryMapping<'products'> = (t) => (b) =>
  b
    .addCriterion('productId', (r: Row<'products'>) => r.id)
    .addCriterion('categoryId', (r: Row<'products'>) => r.categoryId)
    .addCriterion('supplierId', (r: Row<'products'>) => r.supplierId)
    .addCriterion('sku', (r: Row<'products'>) => r.sku)
    .addCriterion('ean', (r: Row<'products'>) => r.ean)
    .addCriterion('name', t('name'))
    .addCriterion('active', (r: Row<'products'>) => r.active);
