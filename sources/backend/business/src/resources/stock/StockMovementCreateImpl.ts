/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /stock/movements` on the server: the user's unit, an existing product, kind and quantity (an adjustment may
 * be negative, never zero); posts the movement. 201 with the resulting stock.
 */
import { StockMovementCreate } from 'petshop-shared-api';
import { fail } from '../../rest/resource';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';
import { assertUnit } from '../../rest/params';
import { int, oneOf } from '../../validate';
import { findProduct } from '../catalog/catalog_mapping';
import { moveStock } from './stock_mapping';

export class StockMovementCreateImpl extends ApiImpl<StockMovementCreate> {
  constructor() {
    super(StockMovementCreate);
  }

  async execute(action: StockMovementCreate, session: ServerSession): Promise<StockMovementCreate.Outcome> {
    const caller = { repo: session.repo, user: session.currentUser };
    const body = action.fields;
    const unitId = int(body, 'unitId', { label: 'unit' });
    await assertUnit(caller, unitId);
    const productId = (await findProduct(caller, int(body, 'productId', { label: 'product' }))).id;
    const kind = oneOf(body, 'kind', ['in', 'out', 'adjustment'] as const, { label: 'kind' });
    const quantity = int(body, 'quantity', { label: 'quantity', min: kind === 'adjustment' ? -100_000 : 1, max: 100_000 });
    if (quantity === 0) throw fail(StockMovementCreate.Errors.QuantityZero, 'catalog.quantityZero');
    return action.outcome({ level: await moveStock(caller, productId, unitId, kind, quantity) }, 201);
  }
}
