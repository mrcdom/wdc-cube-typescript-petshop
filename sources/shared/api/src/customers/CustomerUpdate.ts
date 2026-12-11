/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `PUT /customers/:id` — changes a customer (absent fields stay as they are).
 */
import { RestAction } from '../rest_action';
import { body, path } from '../rest_fields';
import { Reply } from '../rest_reply';
import { id, object } from '../codecs/index';
import type { RestOutcome, RestProfiles, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { CustomerErrors, type CustomerFields, type CustomerRow } from './customer_types';

/** Changes a customer. */
export class CustomerUpdate extends RestAction<CustomerUpdate.Outcome, CustomerUpdate> {
  static override readonly route: RestRoute = {
    method: 'PUT',
    path: '/customers/:id',
  };
  static override readonly profiles: RestProfiles = ['manager', 'receptionist', 'cashier'] satisfies Profile[];
  static override readonly reply: Reply<CustomerUpdate.Outcome> = Reply.body('customer');

  // prettier-ignore
  /** The customer. */
  @path('id', id) id!: number;
  // prettier-ignore
  /** The fields to change. */
  @body(object)   fields!: CustomerUpdate.Fields;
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
