/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /customers/:id` on the server: the customer row.
 */
import { CustomerGet } from 'petshop-shared-api';
import { pathId, type ResourceDeps } from '../../rest/resource';
import { customerRow } from '../shared-data';
import { findCustomer, today } from './customer_mapping';
import type { ServerSession } from '../../rest/server-session';

export class CustomerGetResource extends CustomerGet {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<CustomerGet.Outcome> {
    const caller = { repo: this.deps.repo };
    const customer = await findCustomer(caller, pathId(this.pathParams['id']));
    return this.outcome({ customer: await customerRow(caller.repo, customer, today(caller)) });
  }
}
