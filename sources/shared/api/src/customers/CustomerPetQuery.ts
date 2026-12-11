/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /customers/:id/pets` — the customer's pets.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestReply, RestResponse, RestRoute } from '../rest_types';
import { CustomerErrors } from './customer_types';
import type { PetRow } from '../pets/pet_types';

/** The customer's pets. */
export class CustomerPetQuery extends RestAction<CustomerPetQuery.Outcome> {
  static override readonly route: RestRoute = {
    method: 'GET',
    path: '/customers/:id/pets',
  };

  /** The customer. */
  id(id: number): this {
    this.pathParams['id'] = id;
    return this;
  }

  protected override decode(reply: RestReply): CustomerPetQuery.Outcome {
    return this.decoded(reply, { pets: reply.body as PetRow[] });
  }

  override encode(outcome: CustomerPetQuery.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.pets };
  }
}

export namespace CustomerPetQuery {
  export interface Outcome extends RestOutcome {
    /** The pets. */
    pets: PetRow[];
  }

  export const Errors = {
    NotFound: CustomerErrors.NotFound,
  } as const;
}
