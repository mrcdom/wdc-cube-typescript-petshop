/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `DELETE /customers/:id` on the server: only without visits or purchases; the pets (with vaccines and medical notes) go along. 204.
 */
import { CustomerDelete } from 'petshop-shared-api';
import { CustomerCriteria, SaleCriteria, VisitCriteria } from 'petshop-backend-domain';
import { ProjectionValues } from 'wdc-persistence-domain';
import { fail } from '../../rest/resource';
import { petIdsOf, removePet } from '../pets/pet_mapping';
import { findCustomer } from './customer_mapping';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';

export class CustomerDeleteImpl extends ApiImpl<CustomerDelete> {
  constructor() {
    super(CustomerDelete);
  }

  async execute(action: CustomerDelete, session: ServerSession): Promise<CustomerDelete.Outcome> {
    const caller = { repo: session.repo };
    const { repo } = caller;
    const customer = await findCustomer(caller, action.id, { id: ProjectionValues.INSTANCE.i64 });
    const customerId = customer.id!;
    const pets = await petIdsOf(caller, customerId);
    // prettier-ignore
    const visits = pets.length > 0 && (await repo.visits.count(new VisitCriteria()
      .petId().in(pets))) > 0;
    // prettier-ignore
    const sales = (await repo.sales.count(new SaleCriteria()
      .customerId().eq(customerId))) > 0;

    if (visits || sales) throw fail(CustomerDelete.Errors.InUse, 'customers.customerInUse');
    for (const petId of pets) await removePet(caller, petId);
    await repo.customers.delete(new CustomerCriteria().customerId().eq(customerId));
    return action.outcome({}, 204);
  }
}
