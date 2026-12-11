/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /pets/:id/medical-notes` — writes in the medical notes (veterinarian or manager only; the HTML is sanitized). 201 with the note.
 */
import { RestAction } from '../rest_action';
import { body, path } from '../rest_fields';
import { Reply } from '../rest_reply';
import { id, object } from '../codecs/index';
import type { RestOutcome, RestRoute } from '../rest_types';
import { PetErrors, type MedicalNoteRow } from './pet_types';

/** Writes in the medical notes. */
export class MedicalNoteCreate extends RestAction<MedicalNoteCreate.Outcome, MedicalNoteCreate> {
  static override readonly route: RestRoute = {
    method: 'POST',
    path: '/pets/:id/medical-notes',
  };
  static override readonly reply: Reply<MedicalNoteCreate.Outcome> = Reply.body('note');

  // prettier-ignore
  /** The pet. */
  @path('id', id) id!: number;
  // prettier-ignore
  /** The note (HTML) and its attachments (ids from `/files`). */
  @body(object)   fields!: MedicalNoteCreate.Fields;
}

export namespace MedicalNoteCreate {
  /** The request body. */
  export type Fields = { html: string; attachmentIds?: number[] };

  export interface Outcome extends RestOutcome {
    /** The created note. */
    note: MedicalNoteRow;
  }

  export const Errors = {
    NotFound: PetErrors.NotFound,
    VetOnly: PetErrors.RecordVetOnly,
    Invalid: PetErrors.Invalid,
  } as const;
}
