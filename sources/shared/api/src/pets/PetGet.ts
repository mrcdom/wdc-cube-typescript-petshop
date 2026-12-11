/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /pets/:id` — a pet (the row, with customer, species, breed and photo).
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestReply, RestResponse, RestRoute } from '../rest_types';
import { PetErrors, type PetRow } from './pet_types';

/** A pet. */
export class PetGet extends RestAction<PetGet.Outcome> {
  static override readonly route: RestRoute = {
    method: 'GET',
    path: '/pets/:id',
  };

  /** The pet. */
  id(id: number): this {
    this.pathParams['id'] = id;
    return this;
  }

  protected override decode(reply: RestReply): PetGet.Outcome {
    return this.decoded(reply, { pet: reply.body as PetRow });
  }

  override encode(outcome: PetGet.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.pet };
  }
}

export namespace PetGet {
  export interface Outcome extends RestOutcome {
    /** The pet. */
    pet: PetRow;
  }

  export const Errors = {
    NotFound: PetErrors.NotFound,
  } as const;
}
