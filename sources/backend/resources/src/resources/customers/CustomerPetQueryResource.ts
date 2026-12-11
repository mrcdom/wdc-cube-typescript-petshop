/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /customers/:id/pets` on the server: the rows of the customer's pets.
 */
import { CustomerPetQuery } from 'petshop-shared-api';
import { pathId, type ResourceDeps } from '../../rest/resource';
import { petsOf } from '../pets/pet_mapping';
import { petRows } from '../shared-data';
import { findCustomer } from './customer_mapping';
import type { ServerSession } from '../../rest/server-session';

export class CustomerPetQueryResource extends CustomerPetQuery {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<CustomerPetQuery.Outcome> {
    const caller = { data: this.deps.data };
    const customer = await findCustomer(caller, pathId(this.pathParams['id']));
    return this.outcome({ pets: await petRows(caller.data, await petsOf(caller, customer.id)) });
  }
}
