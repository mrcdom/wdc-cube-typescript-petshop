/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Os critérios da coleção `especies` sobre a tabela em memória.
 */
import type { QueryMapping, Row } from './query-mapping';

export const especies: QueryMapping<'especies'> = (t) => (b) => b.addCriterion('speciesId', (r: Row<'especies'>) => r.id).addCriterion('name', t('name'));
