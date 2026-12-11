/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /pets/:id/medical-notes` — writes in the medical notes (veterinarian or manager only; the HTML is sanitized). 201 with the note.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestReply, RestResponse, RestRoute } from '../rest_types';
import { PetErrors, type MedicalNoteRow } from './pet_types';

/** Writes in the medical notes. */
export class MedicalNoteCreate extends RestAction<MedicalNoteCreate.Outcome> {
  static override readonly route: RestRoute = {
    method: 'POST',
    path: '/pets/:id/medical-notes',
  };

  /** The pet. */
  id(id: number): this {
    this.pathParams['id'] = id;
    return this;
  }

  /** The fields (replaces the body). */
  fields(fields: MedicalNoteCreate.Fields): this {
    this.body = fields;
    return this;
  }

  /** The note (HTML). */
  html(html: string): this {
    return this.bodyField('html', html);
  }

  /** The attachments (ids from `/files`). */
  attachmentIds(ids: readonly number[]): this {
    return this.bodyField('attachmentIds', [...ids]);
  }

  protected override decode(reply: RestReply): MedicalNoteCreate.Outcome {
    return this.decoded(reply, { note: reply.body as MedicalNoteRow });
  }

  override encode(outcome: MedicalNoteCreate.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.note };
  }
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
