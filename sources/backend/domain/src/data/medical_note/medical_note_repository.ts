/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 */
import type { MedicalNote } from 'petshop-shared-api';
import type { MedicalNoteCriteria } from './medical_note_criteria';
import type { SequencedRepository } from '../sequenced_repository';

export type MedicalNoteRepository = SequencedRepository<MedicalNote, MedicalNoteCriteria>;
