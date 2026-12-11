/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { PetshopCriteria } from '../petshop_criteria';
import type { MedicalNote } from './medical_note';

/** The provisioned orderings (`withOrderBy`); each breaks ties by the key. */
export const MedicalNoteOrderBy = {
  /** Most recent note date first (the pet's record). */
  MOST_RECENT_FIRST: 'MOST_RECENT_FIRST',
} as const;

export class MedicalNoteCriteria extends PetshopCriteria<MedicalNote> {
  readonly #noteId = this.comparable<number>('noteId');
  readonly #petId = this.comparable<number>('petId');
  readonly #vetId = this.comparable<number>('vetId');
  readonly #date = this.comparable<string>('date');
  noteId() {
    return this.#noteId;
  }
  petId() {
    return this.#petId;
  }
  vetId() {
    return this.#vetId;
  }
  date() {
    return this.#date;
  }
}
