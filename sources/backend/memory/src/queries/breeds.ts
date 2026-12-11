/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Os critérios da coleção `breeds` sobre a tabela em memória.
 */
import type { QueryMapping, Row } from './query-mapping';

export const breeds: QueryMapping<'breeds'> = (t) => (b) =>
  b
    .addCriterion('breedId', (r: Row<'breeds'>) => r.id)
    .addCriterion('speciesId', (r: Row<'breeds'>) => r.speciesId)
    .addCriterion('group', t('group'))
    .addCriterion('name', t('name'));
