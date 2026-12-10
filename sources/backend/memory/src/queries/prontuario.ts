/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Os critérios da coleção `prontuario` sobre a tabela em memória.
 */
import type { QueryMapping, Row } from './query-mapping';

export const prontuario: QueryMapping<'prontuario'> = () => (b) =>
  b
    .addCriterion('noteId', (r: Row<'prontuario'>) => r.id)
    .addCriterion('petId', (r: Row<'prontuario'>) => r.petId)
    .addCriterion('vetId', (r: Row<'prontuario'>) => r.vetId)
    .addCriterion('date', (r: Row<'prontuario'>) => r.date);
