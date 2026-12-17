/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /customers/:id/pets` on the server: the rows of the customer's pets.
 */
import { CustomerPetQuery } from 'petshop-shared-api';
import { PetCriteria } from 'petshop-backend-domain';
import { petRows } from '../shared-data';
import { findCustomer } from './customer_mapping';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';

export class CustomerPetQueryImpl extends ApiImpl<CustomerPetQuery> {
  constructor() {
    super(CustomerPetQuery);
  }

  async execute(action: CustomerPetQuery, session: ServerSession): Promise<CustomerPetQuery.Outcome> {
    const caller = { repo: session.repo };
    const customer = await findCustomer(caller, action.id);
    return action.outcome({ pets: await petRows(caller.repo, new PetCriteria().customerId().eq(customer.id!), session.server.fileUrls) });
  }
}
