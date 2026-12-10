/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Os critérios da coleção `arquivos` sobre a tabela em memória.
 */
import type { QueryMapping, Row } from './query-mapping';

export const arquivos: QueryMapping<'arquivos'> = () => (b) =>
  b.addCriterion('fileId', (r: Row<'arquivos'>) => r.id).addCriterion('userId', (r: Row<'arquivos'>) => r.userId);
