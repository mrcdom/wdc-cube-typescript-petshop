/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `PUT /customers/:id` on the server: the customer (404), the body (400) and the present fields (422/409). Writes the
 * record's fields that changed (the phones rewritten only when they did).
 */
import { CustomerUpdate } from 'petshop-shared-api';
import { customerBeanOf, customerOf, customerRecordProjection, customerRow } from '../shared-data';
import { findCustomer, readCustomer, today } from './customer_mapping';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';

export class CustomerUpdateImpl extends ApiImpl<CustomerUpdate> {
  constructor() {
    super(CustomerUpdate);
  }

  async execute(action: CustomerUpdate, session: ServerSession): Promise<CustomerUpdate.Outcome> {
    const caller = { repo: session.repo, user: session.currentUser };
    const current = await findCustomer(caller, action.id);
    const record = customerOf(current);
    const fields = await readCustomer(caller, action.fields, record);
    await caller.repo.customers.update(customerBeanOf({ ...record, ...fields }), current, customerRecordProjection());
    return action.outcome({ customer: (await customerRow(caller.repo, record.id, today(caller)))! });
  }
}
