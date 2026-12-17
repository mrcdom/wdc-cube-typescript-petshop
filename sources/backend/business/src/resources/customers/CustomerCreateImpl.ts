/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /customers` on the server: validates the fields (valid and unique CPF) and registers with a zero balance. 201.
 */
import { CustomerCreate } from 'petshop-shared-api';
import { customerBeanOf, customerRow } from '../shared-data';
import { readCustomer, today } from './customer_mapping';
import { received } from '../../validate';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';

export class CustomerCreateImpl extends ApiImpl<CustomerCreate> {
  constructor() {
    super(CustomerCreate);
  }

  async execute(action: CustomerCreate, session: ServerSession): Promise<CustomerCreate.Outcome> {
    const caller = { repo: session.repo, user: session.currentUser };
    const fields = await readCustomer(caller, received(action.fields));
    const customer = customerBeanOf({ ...fields, balance: 0, createdAt: caller.repo.context.now() });
    await caller.repo.customers.insert(customer);
    return action.outcome({ customer: (await customerRow(caller.repo, customer.id!, today(caller)))! }, 201);
  }
}
