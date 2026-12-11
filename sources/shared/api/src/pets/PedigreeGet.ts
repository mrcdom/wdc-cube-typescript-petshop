/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /pets/:id/pedigree` — the pet, its ancestors (3 generations) and its offspring.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestReply, RestResponse, RestRoute } from '../rest_types';
import { PetErrors, type Pedigree } from './pet_types';

/** The pet's pedigree. */
export class PedigreeGet extends RestAction<PedigreeGet.Outcome> {
  static override readonly route: RestRoute = {
    method: 'GET',
    path: '/pets/:id/pedigree',
  };

  /** The pet. */
  id(id: number): this {
    this.pathParams['id'] = id;
    return this;
  }

  protected override decode(reply: RestReply): PedigreeGet.Outcome {
    return this.decoded(reply, { pedigree: reply.body as Pedigree });
  }

  override encode(outcome: PedigreeGet.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.pedigree };
  }
}

export namespace PedigreeGet {
  export interface Outcome extends RestOutcome {
    /** The pedigree. */
    pedigree: Pedigree;
  }

  export const Errors = {
    NotFound: PetErrors.NotFound,
  } as const;
}
