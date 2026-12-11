/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /pets/:id/medical-notes` — the pet's medical notes, most recent first.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestReply, RestResponse, RestRoute } from '../rest_types';
import { PetErrors, type MedicalNoteRow } from './pet_types';

/** The pet's medical notes. */
export class MedicalNoteQuery extends RestAction<MedicalNoteQuery.Outcome> {
  static override readonly route: RestRoute = {
    method: 'GET',
    path: '/pets/:id/medical-notes',
  };

  /** The pet. */
  id(id: number): this {
    this.pathParams['id'] = id;
    return this;
  }

  protected override decode(reply: RestReply): MedicalNoteQuery.Outcome {
    return this.decoded(reply, { notes: reply.body as MedicalNoteRow[] });
  }

  override encode(outcome: MedicalNoteQuery.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.notes };
  }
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
