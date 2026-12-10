/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Os critérios da coleção `senhas` sobre a tabela em memória.
 */
import type { QueryMapping, Row } from './query-mapping';

export const senhas: QueryMapping<'senhas'> = () => (b) => b.addCriterion('userId', (r: Row<'senhas'>) => r.id);
