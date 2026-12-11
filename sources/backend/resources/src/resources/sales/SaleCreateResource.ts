/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /sales` on the server: opens the draft in the (user's) unit, with the seller and the optional customer.
 */
import { SaleCreate } from 'petshop-shared-api';
import { objectBody, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { assertUnit } from '../../rest/params';
import { int } from '../../validate';
import { Sale } from 'petshop-backend-domain';
import { readCustomerId, saleDetailById } from './sale_mapping';

export class SaleCreateResource extends SaleCreate {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(session: ServerSession): Promise<SaleCreate.Outcome> {
    const caller = { repo: this.deps.repo, user: session.currentUser };
    const { repo, user } = caller;
    const body = objectBody(this.body);
    const unitId = int(body, 'unitId', { label: 'unit' });
    await assertUnit(caller, unitId);
    const customerId = await readCustomerId(caller, body);
    const sale = new Sale();
    sale.unit = { id: unitId };
    sale.seller = { id: user.id };
    if (customerId !== null) sale.customer = { id: customerId };
    sale.status = 'draft';
    sale.items = [];
    sale.payments = [];
    sale.total = 0;
    sale.at = repo.context.now();
    await repo.sales.insert(sale);
    return this.outcome({ sale: await saleDetailById(caller, sale.id!) }, 201);
  }
}
