/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /customers` on the server: validates the fields (valid and unique CPF) and registers with a zero balance. 201.
 */
import { CustomerCreate } from 'petshop-shared-api';
import { type ResourceDeps } from '../../rest/resource';
import { customerBeanOf, customerRow } from '../shared-data';
import { readCustomer, today } from './customer_mapping';
import { received } from '../../validate';
import type { ServerSession } from '../../rest/server-session';

export class CustomerCreateResource extends CustomerCreate {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(session: ServerSession): Promise<CustomerCreate.Outcome> {
    const caller = { repo: this.deps.repo, user: session.currentUser };
    const fields = await readCustomer(caller, received(this.fields));
    const customer = customerBeanOf({ ...fields, balance: 0, createdAt: caller.repo.context.now() });
    await caller.repo.customers.insert(customer);
    return this.outcome({ customer: (await customerRow(caller.repo, customer.id!, today(caller)))! }, 201);
  }
}
