/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /pets/:id/medical-notes` — the pet's medical notes, most recent first.
 */
import { RestAction } from '../rest_action';
import { path } from '../rest_fields';
import { Reply } from '../rest_reply';
import { id } from '../codecs/index';
import type { RestOutcome, RestRoute } from '../rest_types';
import { PetErrors, type MedicalNoteRow } from './pet_types';

/** The pet's medical notes. */
export class MedicalNoteQuery extends RestAction<MedicalNoteQuery.Outcome, MedicalNoteQuery> {
  static override readonly route: RestRoute = {
    method: 'GET',
    path: '/pets/:id/medical-notes',
  };
  static override readonly reply: Reply<MedicalNoteQuery.Outcome> = Reply.body('notes');

  // prettier-ignore
  /** The pet. */
  @path('id', id) id!: number;
}

export namespace MedicalNoteQuery {
  export interface Outcome extends RestOutcome {
    /** The notes. */
    notes: MedicalNoteRow[];
  }

  export const Errors = {
    NotFound: PetErrors.NotFound,
  } as const;
}
