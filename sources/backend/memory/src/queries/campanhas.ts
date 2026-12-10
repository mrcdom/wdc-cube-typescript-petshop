/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Os critérios da coleção `campanhas` sobre a tabela em memória.
 */
import type { QueryMapping, Row } from './query-mapping';

export const campanhas: QueryMapping<'campanhas'> = () => (b) =>
  b
    .addCriterion('campaignId', (r: Row<'campanhas'>) => r.id)
    .addCriterion('status', (r: Row<'campanhas'>) => r.status)
    .addCriterion('bannerId', (r: Row<'campanhas'>) => r.bannerId);
