/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Os critérios da coleção `categories` sobre a tabela em memória.
 */
import type { QueryMapping, Row } from './query-mapping';

export const categories: QueryMapping<'categories'> = () => (b) =>
  b.addCriterion('categoryId', (r: Row<'categories'>) => r.id).addCriterion('parentId', (r: Row<'categories'>) => r.parentId);
