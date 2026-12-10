/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Os critérios da coleção `unidades` sobre a tabela em memória.
 */
import type { QueryMapping, Row } from './query-mapping';

export const unidades: QueryMapping<'unidades'> = () => (b) => b.addCriterion('unitId', (r: Row<'unidades'>) => r.id);
