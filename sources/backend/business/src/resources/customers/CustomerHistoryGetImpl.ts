/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /customers/:id/history` on the server: up to 100 visits (of the pets) and 100 purchases, most recent first.
 */
import { CustomerHistoryGet } from 'petshop-shared-api';
import { SaleCriteria, SaleOrderBy, VisitCriteria } from 'petshop-backend-domain';
import { petIdsOf } from '../pets/pet_mapping';
import { saleRowOf, saleRowProjection, visitRows } from '../shared-data';
import { findCustomer } from './customer_mapping';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';
import { ProjectionValues } from 'wdc-persistence-domain';

export class CustomerHistoryGetImpl extends ApiImpl<CustomerHistoryGet> {
  constructor() {
    super(CustomerHistoryGet);
  }

  async execute(action: CustomerHistoryGet, session: ServerSession): Promise<CustomerHistoryGet.Outcome> {
    const caller = { repo: session.repo };
    const { repo } = caller;
    const customer = await findCustomer(caller, action.id, { id: ProjectionValues.INSTANCE.i64 });
    const customerId = customer.id!;
    // the pets' visits (one query), most recent first; ties in the pets' order, then by key
    const pets = await petIdsOf(caller, customerId);
    const petOrder = new Map(pets.map((id, i) => [id, i]));
    const visits =
      pets.length === 0
        ? []
        : (await visitRows(repo, new VisitCriteria().petId().in(pets)))
            .sort((a, b) => b.start.localeCompare(a.start) || petOrder.get(a.petId)! - petOrder.get(b.petId)! || a.id - b.id)
            .slice(0, 100);
    // prettier-ignore
    const recent = await repo.sales.fetch(new SaleCriteria()
      .customerId().eq(customerId)
      .withOrderBy(SaleOrderBy.MOST_RECENT_FIRST)
      .withProjection(saleRowProjection()), 0, 100);
    const sales = recent.map(saleRowOf);

    return action.outcome({ history: { visits, sales } });
  }
}
