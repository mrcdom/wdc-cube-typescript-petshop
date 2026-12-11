/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The medical note as the API sees it: the bean → DTO conversion, and the row with the attachments' signed addresses.
 */
import type { MedicalNote as MedicalNoteDto, MedicalNoteRow } from 'petshop-shared-api';
import type { MedicalNote } from 'petshop-backend-domain';
import type { FileUrls } from '../files/file_urls';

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

/** The API's row of a medical note: the record, the author's name and the attachments with their signed addresses. */
export function medicalNoteRowOf(note: MedicalNote, vetName: string, urls: FileUrls): MedicalNoteRow {
  const record = medicalNoteOf(note);
  return { ...record, vetName, attachments: record.attachmentIds.map((id) => urls.link(id)) };
}
