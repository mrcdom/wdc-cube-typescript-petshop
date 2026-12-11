/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /customers` — registers a customer (valid and unique CPF, at least one phone). 201 with the customer row.
 */
import { RestAction } from '../rest_action';
import { body } from '../rest_fields';
import { Reply } from '../rest_reply';
import { object } from '../codecs/index';
import type { RestOutcome, RestProfiles, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { CustomerErrors, type CustomerFields, type CustomerRow } from './customer_types';

/** Registers a customer. */
export class CustomerCreate extends RestAction<CustomerCreate.Outcome, CustomerCreate> {
  static override readonly route: RestRoute = {
    method: 'POST',
    path: '/customers',
  };
  static override readonly profiles: RestProfiles = ['manager', 'receptionist', 'cashier'] satisfies Profile[];
  static override readonly reply: Reply<CustomerCreate.Outcome> = Reply.body('customer');

  // prettier-ignore
  /** The fields. */
  @body(object) fields!: CustomerCreate.Fields;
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
