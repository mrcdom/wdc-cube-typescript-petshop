/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `PUT /customers/:id` on the server: the customer (404), the body (400) and the present fields (422/409).
 */
import { CustomerUpdate } from 'petshop-shared-api';
import { objectBody, pathId, type ResourceDeps } from '../../rest/resource';
import { customerRow } from '../shared-data';
import { findCustomer, readCustomer, today } from './customer_mapping';
import type { ServerSession } from '../../rest/server-session';

export class CustomerUpdateResource extends CustomerUpdate {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(session: ServerSession): Promise<CustomerUpdate.Outcome> {
    const caller = { data: this.deps.data, user: session.currentUser };
    const current = await findCustomer(caller, pathId(this.pathParams['id']));
    const fields = await readCustomer(caller, objectBody(this.body), current);
    return this.outcome({ customer: await customerRow(caller.data, await caller.data.customers.save({ ...current, ...fields }), today(caller)) });
  }
}
