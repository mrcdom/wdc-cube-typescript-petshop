/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /suppliers/:id/purchase-orders` on the server: a draft purchase order for one of the user's units. 201.
 */
import { PurchaseOrderCreate } from 'petshop-shared-api';
import { objectBody, pathId, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { assertUnit } from '../../rest/params';
import { int } from '../../validate';
import { purchaseOrderBeanOf, purchaseOrderOf } from '../shared-data';
import { findSupplier, readOrderItems } from './supplier_mapping';

export class PurchaseOrderCreateResource extends PurchaseOrderCreate {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(session: ServerSession): Promise<PurchaseOrderCreate.Outcome> {
    const caller = { repo: this.deps.repo, user: session.currentUser };
    const supplier = await findSupplier(caller, pathId(this.pathParams['id']));
    const body = objectBody(this.body);
    const unitId = int(body, 'unitId', { label: 'unit' });
    await assertUnit(caller, unitId);
    const items = await readOrderItems(caller, body, supplier.id);
    const order = purchaseOrderBeanOf({ supplierId: supplier.id, unitId, status: 'draft', items, createdAt: caller.repo.context.now() });
    await caller.repo.purchaseOrders.insert(order);
    return this.outcome({ order: purchaseOrderOf(order) }, 201);
  }
}
