/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Os critérios da coleção `servicos` sobre a tabela em memória.
 */
import type { QueryMapping, Row } from './query-mapping';

export const servicos: QueryMapping<'servicos'> = () => (b) =>
  b.addCriterion('serviceId', (r: Row<'servicos'>) => r.id).addCriterion('category', (r: Row<'servicos'>) => r.category);
