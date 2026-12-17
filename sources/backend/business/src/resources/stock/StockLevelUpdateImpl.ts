/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `PUT /stock/:productId/:unitId` on the server: minimum, batch and expiry (`null` clears) of a product's stock level in one
 * of the user's units; absent fields stay as they are.
 */
import { StockLevelUpdate } from 'petshop-shared-api';
import { fail } from '../../rest/resource';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';
import { assertUnit } from '../../rest/params';
import { int, received, str } from '../../validate';
import { saveStockLevel, stockLevelAt } from '../shared-data';

export class StockLevelUpdateImpl extends ApiImpl<StockLevelUpdate> {
  constructor() {
    super(StockLevelUpdate);
  }

  async execute(action: StockLevelUpdate, session: ServerSession): Promise<StockLevelUpdate.Outcome> {
    const caller = { repo: session.repo, user: session.currentUser };
    const unitId = action.unit;
    await assertUnit(caller, unitId);
    const level = await stockLevelAt(caller.repo, action.product, unitId);
    if (!level) throw fail(StockLevelUpdate.Errors.NotFound, 'notFound.stock');
    const body = received(action.fields);
    const saved = await saveStockLevel(
      caller.repo,
      {
        ...level,
        minimum: int(body, 'minimum', { label: 'minimum', min: 0, required: false }) ?? level.minimum,
        batch: str(body, 'batch', { label: 'batch', required: false, max: 20 }) ?? level.batch,
        expires:
          body['expires'] === null ? null : (str(body, 'expires', { label: 'expiry', required: false, pattern: /^\d{4}-\d{2}-\d{2}$/ }) ?? level.expires),
      },
      level,
    );
    return action.outcome({ level: saved });
  }
}
