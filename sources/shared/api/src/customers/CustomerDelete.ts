/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `DELETE /customers/:id` — deletes a customer without visits or purchases (the pets, vaccines and medical notes go along). 204.
 */
import { RestAction } from '../rest_action';
import { path } from '../rest_fields';
import { Reply } from '../rest_reply';
import { id } from '../codecs/index';
import type { RestOutcome, RestProfiles, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { CustomerErrors } from './customer_types';

/** Deletes a customer. */
export class CustomerDelete extends RestAction<CustomerDelete.Outcome, CustomerDelete> {
  static override readonly route: RestRoute = {
    method: 'DELETE',
    path: '/customers/:id',
  };
  static override readonly profiles: RestProfiles = ['manager', 'receptionist'] satisfies Profile[];
  static override readonly reply: Reply<CustomerDelete.Outcome> = Reply.empty();

  // prettier-ignore
  /** The customer. */
  @path('id', id) id!: number;
}

export namespace CustomerDelete {
  export type Outcome = RestOutcome;

  export const Errors = {
    NotFound: CustomerErrors.NotFound,
    InUse: CustomerErrors.InUse,
  } as const;
}
