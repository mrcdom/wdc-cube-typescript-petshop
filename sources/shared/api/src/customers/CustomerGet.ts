/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /customers/:id` — a customer (the row, with the pet count and the situation).
 */
import { RestAction } from '../rest_action';
import { path } from '../rest_fields';
import { Reply } from '../rest_reply';
import { id } from '../codecs/index';
import type { RestOutcome, RestRoute } from '../rest_types';
import { CustomerErrors, type CustomerRow } from './customer_types';

/** A customer. */
export class CustomerGet extends RestAction<CustomerGet.Outcome, CustomerGet> {
  static override readonly route: RestRoute = {
    method: 'GET',
    path: '/customers/:id',
  };
  static override readonly reply: Reply<CustomerGet.Outcome> = Reply.body('customer');

  // prettier-ignore
  /** The customer. */
  @path('id', id) id!: number;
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
