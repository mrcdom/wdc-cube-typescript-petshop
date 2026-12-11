/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Os critérios da coleção `units` sobre a tabela em memória.
 */
import type { QueryMapping, Row } from './query-mapping';

export const units: QueryMapping<'units'> = () => (b) => b.addCriterion('unitId', (r: Row<'units'>) => r.id);
