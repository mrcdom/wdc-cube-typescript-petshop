/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /stock/counts` on the server: for each count that differs from the unit's stock, an adjustment
 * movement. Returns how many were adjusted.
 */
import { InventoryCreate } from 'petshop-shared-api';
import { fail, objectBody, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { assertUnit } from '../../rest/params';
import { int, objects } from '../../validate';
import { stockLevelAt } from '../shared-data';
import { moveStock } from './stock_mapping';

export class InventoryCreateResource extends InventoryCreate {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(session: ServerSession): Promise<InventoryCreate.Outcome> {
    const caller = { repo: this.deps.repo, user: session.currentUser };
    const body = objectBody(this.body);
    const unitId = int(body, 'unitId', { label: 'unit' });
    await assertUnit(caller, unitId);
    let adjusted = 0;
    for (const count of objects(body, 'counts', { label: 'counts' })) {
      const productId = int(count, 'productId', { label: 'product' });
      const quantity = int(count, 'quantity', { label: 'countedQuantity', min: 0 });
      const level = await stockLevelAt(caller.repo, productId, unitId);
      if (!level) throw fail(InventoryCreate.Errors.NoStock, 'catalog.noStock', { id: productId });
      if (level.quantity === quantity) continue;
      await moveStock(caller, productId, unitId, 'adjustment', quantity - level.quantity);
      adjusted++;
    }
    return this.outcome({ adjusted });
  }
}
