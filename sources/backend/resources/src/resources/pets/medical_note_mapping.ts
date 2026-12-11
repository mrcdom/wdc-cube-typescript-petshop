/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The medical note as the API sees it: the projection (with the author's name) and the bean → DTO conversion.
 */
import type { MedicalNote as MedicalNoteDto } from 'petshop-shared-api';
import type { MedicalNote } from 'petshop-backend-domain';
import { ProjectionValues } from 'wdc-framework-domain';

const PV = ProjectionValues.INSTANCE;

/** The record's fields and the author's name. */
export function medicalNoteProjection(): MedicalNote {
  return { id: PV.i64, pet: { id: PV.i64 }, date: PV.str, vet: { id: PV.i64, name: PV.str }, html: PV.str, attachmentIds: [] };
}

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
