/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Os critérios da coleção `racas` sobre a tabela em memória.
 */
import type { QueryMapping, Row } from './query-mapping';

export const racas: QueryMapping<'racas'> = (t) => (b) =>
  b
    .addCriterion('breedId', (r: Row<'racas'>) => r.id)
    .addCriterion('speciesId', (r: Row<'racas'>) => r.speciesId)
    .addCriterion('group', t('group'))
    .addCriterion('name', t('name'));
