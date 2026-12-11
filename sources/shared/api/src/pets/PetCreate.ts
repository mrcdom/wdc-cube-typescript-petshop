/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /pets` — registers a pet. 201 with the pet row.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestProfiles, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { PetErrors, type PetFields, type PetRow } from './pet_types';

/** Registers a pet. */
export class PetCreate extends RestAction<PetCreate.Outcome> {
  static override readonly route: RestRoute = { method: 'POST', path: '/pets' };
  static override readonly profiles: RestProfiles = ['manager', 'receptionist', 'veterinarian'] satisfies Profile[];

  /** The fields (replaces the body). */
  fields(fields: PetCreate.Fields): this {
    this.body = fields;
    return this;
  }

  protected override decode(reply: RestReply): PetCreate.Outcome {
    return this.decoded(reply, { pet: reply.body as PetRow });
  }

  override encode(outcome: PetCreate.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.pet };
  }
}

export namespace PetCreate {
  /** The request body. */
  export type Fields = PetFields;

  export interface Outcome extends RestOutcome {
    /** The created pet. */
    pet: PetRow;
  }

  export const Errors = {
    Invalid: PetErrors.Invalid,
  } as const;
}
