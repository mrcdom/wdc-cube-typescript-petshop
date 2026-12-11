/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /customers/:id` on the server: the customer row (one query: the row projection).
 */
import { CustomerErrors, CustomerGet } from 'petshop-shared-api';
import { fail, pathId, type ResourceDeps } from '../../rest/resource';
import { customerRow } from '../shared-data';
import { today } from './customer_mapping';
import type { ServerSession } from '../../rest/server-session';

export class CustomerGetResource extends CustomerGet {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<CustomerGet.Outcome> {
    const caller = { repo: this.deps.repo };
    const customer = await customerRow(caller.repo, pathId(this.pathParams['id']), today(caller));
    if (!customer) throw fail(CustomerErrors.NotFound, 'notFound.customer');
    return this.outcome({ customer });
  }
}
