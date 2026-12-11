/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `PUT /pets/:id` — changes a pet (absent fields stay as they are).
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestProfiles, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { PetErrors, type PetFields, type PetRow } from './pet_types';

/** Changes a pet. */
export class PetUpdate extends RestAction<PetUpdate.Outcome> {
  static override readonly route: RestRoute = {
    method: 'PUT',
    path: '/pets/:id',
  };
  static override readonly profiles: RestProfiles = ['manager', 'receptionist', 'veterinarian'] satisfies Profile[];

  /** The pet. */
  id(id: number): this {
    this.pathParams['id'] = id;
    return this;
  }

  /** The fields to change (replaces the body). */
  fields(fields: PetUpdate.Fields): this {
    this.body = fields;
    return this;
  }

  protected override decode(reply: RestReply): PetUpdate.Outcome {
    return this.decoded(reply, { pet: reply.body as PetRow });
  }

  override encode(outcome: PetUpdate.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.pet };
  }
}

export namespace PetUpdate {
  /** The request body. */
  export type Fields = Partial<PetFields>;

  export interface Outcome extends RestOutcome {
    /** The pet as it now stands. */
    pet: PetRow;
  }

  export const Errors = {
    NotFound: PetErrors.NotFound,
    Invalid: PetErrors.Invalid,
  } as const;
}
