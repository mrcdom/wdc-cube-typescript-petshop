/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Os critérios da coleção `services` sobre a tabela em memória.
 */
import type { QueryMapping, Row } from './query-mapping';

export const services: QueryMapping<'services'> = () => (b) =>
  b.addCriterion('serviceId', (r: Row<'services'>) => r.id).addCriterion('category', (r: Row<'services'>) => r.category);
