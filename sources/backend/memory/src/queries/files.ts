/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Os critérios da coleção `files` sobre a tabela em memória.
 */
import type { QueryMapping, Row } from './query-mapping';

export const files: QueryMapping<'files'> = () => (b) =>
  b.addCriterion('fileId', (r: Row<'files'>) => r.id).addCriterion('userId', (r: Row<'files'>) => r.userId);
