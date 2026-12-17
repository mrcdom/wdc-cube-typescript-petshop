/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /suppliers/:id/purchase-orders` on the server: a draft purchase order for one of the user's units. 201.
 */
import { PurchaseOrderCreate } from 'petshop-shared-api';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';
import { assertUnit } from '../../rest/params';
import { int } from '../../validate';
import { purchaseOrderBeanOf, purchaseOrderOf } from '../shared-data';
import { findSupplier, readOrderItems } from './supplier_mapping';

export class PurchaseOrderCreateImpl extends ApiImpl<PurchaseOrderCreate> {
  constructor() {
    super(PurchaseOrderCreate);
  }

  async execute(action: PurchaseOrderCreate, session: ServerSession): Promise<PurchaseOrderCreate.Outcome> {
    const caller = { repo: session.repo, user: session.currentUser };
    const supplier = await findSupplier(caller, action.supplier);
    const body = action.fields;
    const unitId = int(body, 'unitId', { label: 'unit' });
    await assertUnit(caller, unitId);
    const items = await readOrderItems(caller, body, supplier.id);
    const order = purchaseOrderBeanOf({ supplierId: supplier.id, unitId, status: 'draft', items, createdAt: caller.repo.context.now() });
    await caller.repo.purchaseOrders.insert(order);
    return action.outcome({ order: purchaseOrderOf(order) }, 201);
  }
}
