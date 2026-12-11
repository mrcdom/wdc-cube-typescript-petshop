/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /customers/:id` — a customer (the row, with the pet count and the situation).
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestReply, RestResponse, RestRoute } from '../rest_types';
import { CustomerErrors, type CustomerRow } from './customer_types';

/** A customer. */
export class CustomerGet extends RestAction<CustomerGet.Outcome> {
  static override readonly route: RestRoute = {
    method: 'GET',
    path: '/customers/:id',
  };

  /** The customer. */
  id(id: number): this {
    this.pathParams['id'] = id;
    return this;
  }

  protected override decode(reply: RestReply): CustomerGet.Outcome {
    return this.decoded(reply, { customer: reply.body as CustomerRow });
  }

  override encode(outcome: CustomerGet.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.customer };
  }
}

export namespace CustomerGet {
  export interface Outcome extends RestOutcome {
    /** The customer. */
    customer: CustomerRow;
  }

  export const Errors = {
    NotFound: CustomerErrors.NotFound,
  } as const;
}
