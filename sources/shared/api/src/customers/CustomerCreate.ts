/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /customers` — registers a customer (valid and unique CPF, at least one phone). 201 with the customer row.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestProfiles, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { CustomerErrors, type CustomerFields, type CustomerRow } from './customer_types';

/** Registers a customer. */
export class CustomerCreate extends RestAction<CustomerCreate.Outcome> {
  static override readonly route: RestRoute = {
    method: 'POST',
    path: '/customers',
  };
  static override readonly profiles: RestProfiles = ['manager', 'receptionist', 'cashier'] satisfies Profile[];

  /** The fields (replaces the body). */
  fields(fields: CustomerCreate.Fields): this {
    this.body = fields;
    return this;
  }

  protected override decode(reply: RestReply): CustomerCreate.Outcome {
    return this.decoded(reply, { customer: reply.body as CustomerRow });
  }

  override encode(outcome: CustomerCreate.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.customer };
  }
}

export namespace CustomerCreate {
  /** The request body. */
  export type Fields = CustomerFields;

  export interface Outcome extends RestOutcome {
    /** The created customer. */
    customer: CustomerRow;
  }

  export const Errors = {
    Invalid: CustomerErrors.Invalid,
    CpfTaken: CustomerErrors.CpfTaken,
  } as const;
}
