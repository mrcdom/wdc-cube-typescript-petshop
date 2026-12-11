/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Os critérios da coleção `species` sobre a tabela em memória.
 */
import type { QueryMapping, Row } from './query-mapping';

export const species: QueryMapping<'species'> = (t) => (b) => b.addCriterion('speciesId', (r: Row<'species'>) => r.id).addCriterion('name', t('name'));
