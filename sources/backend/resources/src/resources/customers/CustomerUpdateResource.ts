/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `PUT /customers/:id` on the server: the customer (404), the body (400) and the present fields (422/409). Writes the
 * record's fields that changed (the phones rewritten only when they did).
 */
import { CustomerUpdate } from 'petshop-shared-api';
import { objectBody, pathId, type ResourceDeps } from '../../rest/resource';
import { customerBeanOf, customerOf, customerRecordProjection, customerRow } from '../shared-data';
import { findCustomer, readCustomer, today } from './customer_mapping';
import type { ServerSession } from '../../rest/server-session';

export class CustomerUpdateResource extends CustomerUpdate {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(session: ServerSession): Promise<CustomerUpdate.Outcome> {
    const caller = { repo: this.deps.repo, user: session.currentUser };
    const current = await findCustomer(caller, pathId(this.pathParams['id']));
    const record = customerOf(current);
    const fields = await readCustomer(caller, objectBody(this.body), record);
    await caller.repo.customers.update(customerBeanOf({ ...record, ...fields }), current, customerRecordProjection());
    return this.outcome({ customer: (await customerRow(caller.repo, record.id, today(caller)))! });
  }
}
