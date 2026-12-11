/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `DELETE /customers/:id` on the server: only without visits or purchases; the pets (with vaccines and medical notes) go along. 204.
 */
import { CustomerDelete } from 'petshop-shared-api';
import { CustomerCriteria, SaleCriteria, VisitCriteria } from 'petshop-backend-domain';
import { fail, pathId, type ResourceDeps } from '../../rest/resource';
import { petsOf, removePet } from '../pets/pet_mapping';
import { findCustomer } from './customer_mapping';
import type { ServerSession } from '../../rest/server-session';

export class CustomerDeleteResource extends CustomerDelete {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<CustomerDelete.Outcome> {
    const caller = { repo: this.deps.repo };
    const { repo } = caller;
    const customer = await findCustomer(caller, pathId(this.pathParams['id']));
    const pets = await petsOf(caller, customer.id);
    const visits = pets.length > 0 && (await repo.visits.count(new VisitCriteria().petId().in(pets.map((p) => p.id)))) > 0;
    const sales = (await repo.sales.count(new SaleCriteria().customerId().eq(customer.id))) > 0;
    if (visits || sales) throw fail(CustomerDelete.Errors.InUse, 'customers.customerInUse');
    for (const pet of pets) await removePet(caller, pet);
    await repo.customers.delete(new CustomerCriteria().customerId().eq(customer.id));
    return this.outcome({}, 204);
  }
}
