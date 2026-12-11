/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /pets/:id/vaccines` — the pet's vaccines, most recent first.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestReply, RestResponse, RestRoute } from '../rest_types';
import { PetErrors, type Vaccine } from './pet_types';

/** The pet's vaccines. */
export class VaccineQuery extends RestAction<VaccineQuery.Outcome> {
  static override readonly route: RestRoute = {
    method: 'GET',
    path: '/pets/:id/vaccines',
  };

  /** The pet. */
  id(id: number): this {
    this.pathParams['id'] = id;
    return this;
  }

  protected override decode(reply: RestReply): VaccineQuery.Outcome {
    return this.decoded(reply, { vaccines: reply.body as Vaccine[] });
  }

  override encode(outcome: VaccineQuery.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.vaccines };
  }
}

export namespace VaccineQuery {
  export interface Outcome extends RestOutcome {
    /** The vaccines. */
    vaccines: Vaccine[];
  }

  export const Errors = {
    NotFound: PetErrors.NotFound,
  } as const;
}
