/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `DELETE /customers/:id` — deletes a customer without visits or purchases (the pets, vaccines and medical notes go along). 204.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestProfiles, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { CustomerErrors } from './customer_types';

/** Deletes a customer. */
export class CustomerDelete extends RestAction<CustomerDelete.Outcome> {
  static override readonly route: RestRoute = {
    method: 'DELETE',
    path: '/customers/:id',
  };
  static override readonly profiles: RestProfiles = ['manager', 'receptionist'] satisfies Profile[];

  /** The customer. */
  id(id: number): this {
    this.pathParams['id'] = id;
    return this;
  }

  protected override decode(reply: RestReply): CustomerDelete.Outcome {
    return this.decoded(reply, {});
  }

  override encode(outcome: CustomerDelete.Outcome): RestResponse {
    return { status: outcome.status };
  }
}

export namespace CustomerDelete {
  export type Outcome = RestOutcome;

  export const Errors = {
    NotFound: CustomerErrors.NotFound,
    InUse: CustomerErrors.InUse,
  } as const;
}
