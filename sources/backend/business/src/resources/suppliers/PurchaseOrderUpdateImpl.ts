/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `PUT /suppliers/:id/purchase-orders/:orderId` on the server: the status only moves forward; the items only change in
 * the draft; on becoming "received", the items are put into the stock of the order's unit.
 */
import { PurchaseOrderUpdate } from 'petshop-shared-api';
import type { PurchaseOrder } from 'petshop-backend-domain';
import { ProjectionValues } from 'wdc-persistence-domain';
import { fail } from '../../rest/resource';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';
import { oneOf } from '../../validate';
import { purchaseOrderBeanOf, purchaseOrderOf, purchaseOrderRecordProjection } from '../shared-data';
import { moveStock } from '../stock/stock_mapping';
import { findSupplier, readOrderItems } from './supplier_mapping';

const PV = ProjectionValues.INSTANCE;
const STATUSES = ['draft', 'sent', 'received'] as const;

export class PurchaseOrderUpdateImpl extends ApiImpl<PurchaseOrderUpdate> {
  constructor() {
    super(PurchaseOrderUpdate);
  }

  async execute(action: PurchaseOrderUpdate, session: ServerSession): Promise<PurchaseOrderUpdate.Outcome> {
    const caller = { repo: session.repo, user: session.currentUser };
    const supplier = await findSupplier(caller, action.supplier);
    // prettier-ignore
    const found = await caller.repo.purchaseOrders.fetchById(action.order, purchaseOrderRecordProjection());

    const order = found && purchaseOrderOf(found);
    if (!order || order.supplierId !== supplier.id) throw fail(PurchaseOrderUpdate.Errors.OrderNotFound, 'notFound.order');
    const body = action.fields;
    const status = oneOf(body, 'status', STATUSES, { label: 'status', required: false }) ?? order.status;
    if (STATUSES.indexOf(status) < STATUSES.indexOf(order.status)) throw fail(PurchaseOrderUpdate.Errors.OrderBack, 'catalog.orderBack');
    if (order.status !== 'draft' && body['items'] !== undefined) throw fail(PurchaseOrderUpdate.Errors.OrderItems, 'catalog.orderItems');
    const items = body['items'] !== undefined ? await readOrderItems(caller, body, supplier.id) : order.items;
    if (status === 'received' && order.status !== 'received')
      for (const item of items) await moveStock(caller, item.productId, order.unitId, 'in', item.quantity);
    const saved = { ...order, status, items };
    // only the status and the items change
    const projection: PurchaseOrder = { id: PV.i64, status: 'draft', items: purchaseOrderRecordProjection().items };
    await caller.repo.purchaseOrders.update(purchaseOrderBeanOf(saved), purchaseOrderBeanOf(order), projection);
    return action.outcome({ order: saved });
  }
}
