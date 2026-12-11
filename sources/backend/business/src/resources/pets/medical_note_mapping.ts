/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The medical note as the API sees it: the bean → DTO conversion.
 */
import type { MedicalNote as MedicalNoteDto } from 'petshop-shared-api';
import type { MedicalNote } from 'petshop-backend-domain';

/** The API's record of a medical note bean. */
export function medicalNoteOf(note: MedicalNote): MedicalNoteDto {
  return {
    id: note.id!,
    petId: note.pet?.id ?? 0,
    date: note.date ?? '',
    vetId: note.vet?.id ?? 0,
    html: note.html ?? '',
    attachmentIds: note.attachmentIds ?? [],
  };
}
