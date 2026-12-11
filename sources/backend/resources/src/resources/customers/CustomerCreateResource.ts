/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /customers` on the server: validates the fields (valid and unique CPF) and registers with a zero balance. 201.
 */
import { CustomerCreate } from 'petshop-shared-api';
import { objectBody, type ResourceDeps } from '../../rest/resource';
import { customerRow } from '../shared-data';
import { readCustomer, today } from './customer_mapping';
import type { ServerSession } from '../../rest/server-session';

export class CustomerCreateResource extends CustomerCreate {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(session: ServerSession): Promise<CustomerCreate.Outcome> {
    const caller = { data: this.deps.data, user: session.currentUser };
    const fields = await readCustomer(caller, objectBody(this.body));
    const customer = await caller.data.customers.create({ ...fields, balance: 0, createdAt: caller.data.context.now() });
    return this.outcome({ customer: await customerRow(caller.data, customer, today(caller)) }, 201);
  }
}
