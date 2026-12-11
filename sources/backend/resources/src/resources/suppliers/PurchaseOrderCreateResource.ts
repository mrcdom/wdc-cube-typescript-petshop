/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `POST /suppliers/:id/purchase-orders` no servidor: pedido em rascunho para uma unidade do usuário. 201.
 */
import { PurchaseOrderCreate } from 'petshop-shared-api';
import { objectBody, pathId, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { assertUnit } from '../../rest/params';
import { int } from '../../validate';
import { findSupplier, readOrderItems } from './supplier_mapping';

export class PurchaseOrderCreateResource extends PurchaseOrderCreate {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(session: ServerSession): Promise<PurchaseOrderCreate.Outcome> {
    const caller = { data: this.deps.data, user: session.currentUser };
    const supplier = await findSupplier(caller, pathId(this.pathParams['id']));
    const body = objectBody(this.body);
    const unitId = int(body, 'unitId', { label: 'Unidade' });
    await assertUnit(caller, unitId);
    const items = await readOrderItems(caller, body, supplier.id);
    const order = await caller.data.purchaseOrders.create({ supplierId: supplier.id, unitId, status: 'draft', items, createdAt: caller.data.context.now() });
    return this.outcome({ order }, 201);
  }
}
