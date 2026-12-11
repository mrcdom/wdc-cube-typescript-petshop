/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /customers/:id/pets` — the customer's pets.
 */
import { RestAction } from '../rest_action';
import { path } from '../rest_fields';
import { Reply } from '../rest_reply';
import { id } from '../codecs/index';
import type { RestOutcome, RestRoute } from '../rest_types';
import { CustomerErrors } from './customer_types';
import type { PetRow } from '../pets/pet_types';

/** The customer's pets. */
export class CustomerPetQuery extends RestAction<CustomerPetQuery.Outcome, CustomerPetQuery> {
  static override readonly route: RestRoute = {
    method: 'GET',
    path: '/customers/:id/pets',
  };
  static override readonly reply: Reply<CustomerPetQuery.Outcome> = Reply.body('pets');

  // prettier-ignore
  /** The customer. */
  @path('id', id) id!: number;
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
