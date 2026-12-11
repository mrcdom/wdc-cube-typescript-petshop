/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `PUT /customers/:id` — changes a customer (absent fields stay as they are).
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestProfiles, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { CustomerErrors, type CustomerFields, type CustomerRow } from './customer_types';

/** Changes a customer. */
export class CustomerUpdate extends RestAction<CustomerUpdate.Outcome> {
  static override readonly route: RestRoute = {
    method: 'PUT',
    path: '/customers/:id',
  };
  static override readonly profiles: RestProfiles = ['manager', 'receptionist', 'cashier'] satisfies Profile[];

  /** The customer. */
  id(id: number): this {
    this.pathParams['id'] = id;
    return this;
  }

  /** The fields to change (replaces the body). */
  fields(fields: CustomerUpdate.Fields): this {
    this.body = fields;
    return this;
  }

  protected override decode(reply: RestReply): CustomerUpdate.Outcome {
    return this.decoded(reply, { customer: reply.body as CustomerRow });
  }

  override encode(outcome: CustomerUpdate.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.customer };
  }
}

export namespace CustomerUpdate {
  /** The request body. */
  export type Fields = Partial<CustomerFields>;

  export interface Outcome extends RestOutcome {
    /** The customer as it now stands. */
    customer: CustomerRow;
  }

  export const Errors = {
    NotFound: CustomerErrors.NotFound,
    Invalid: CustomerErrors.Invalid,
    CpfTaken: CustomerErrors.CpfTaken,
  } as const;
}
