/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Os critérios da coleção `medical_notes` sobre a tabela em memória.
 */
import type { QueryMapping, Row } from './query-mapping';

export const medical_notes: QueryMapping<'medical_notes'> = () => (b) =>
  b
    .addCriterion('noteId', (r: Row<'medical_notes'>) => r.id)
    .addCriterion('petId', (r: Row<'medical_notes'>) => r.petId)
    .addCriterion('vetId', (r: Row<'medical_notes'>) => r.vetId)
    .addCriterion('date', (r: Row<'medical_notes'>) => r.date);
