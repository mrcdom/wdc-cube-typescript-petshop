/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Os critérios da coleção `categorias` sobre a tabela em memória.
 */
import type { QueryMapping, Row } from './query-mapping';

export const categorias: QueryMapping<'categorias'> = () => (b) =>
  b.addCriterion('categoryId', (r: Row<'categorias'>) => r.id).addCriterion('parentId', (r: Row<'categorias'>) => r.parentId);
