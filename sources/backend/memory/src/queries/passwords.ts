/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Os critérios da coleção `passwords` sobre a tabela em memória.
 */
import type { QueryMapping, Row } from './query-mapping';

export const passwords: QueryMapping<'passwords'> = () => (b) => b.addCriterion('userId', (r: Row<'passwords'>) => r.id);
