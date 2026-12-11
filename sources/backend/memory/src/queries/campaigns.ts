/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Os critérios da coleção `campaigns` sobre a tabela em memória.
 */
import type { QueryMapping, Row } from './query-mapping';

export const campaigns: QueryMapping<'campaigns'> = () => (b) =>
  b
    .addCriterion('campaignId', (r: Row<'campaigns'>) => r.id)
    .addCriterion('status', (r: Row<'campaigns'>) => r.status)
    .addCriterion('bannerId', (r: Row<'campaigns'>) => r.bannerId);
