/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /customers/:id` on the server: the customer row (one query: the row projection).
 */
import { CustomerErrors, CustomerGet } from 'petshop-shared-api';
import { fail } from '../../rest/resource';
import { customerRow } from '../shared-data';
import { today } from './customer_mapping';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';

export class CustomerGetImpl extends ApiImpl<CustomerGet> {
  constructor() {
    super(CustomerGet);
  }

  async execute(action: CustomerGet, session: ServerSession): Promise<CustomerGet.Outcome> {
    const caller = { repo: session.repo };
    const customer = await customerRow(caller.repo, action.id, today(caller));
    if (!customer) throw fail(CustomerErrors.NotFound, 'notFound.customer');
    return action.outcome({ customer });
  }
}
