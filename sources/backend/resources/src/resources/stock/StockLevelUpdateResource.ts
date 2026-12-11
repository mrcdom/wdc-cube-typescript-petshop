/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `PUT /stock/:productId/:unitId` on the server: minimum, batch and expiry (`null` clears) of a product's stock level in one
 * of the user's units; absent fields stay as they are.
 */
import { StockLevelUpdate } from 'petshop-shared-api';
import { fail, objectBody, pathId, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { assertUnit } from '../../rest/params';
import { int, str } from '../../validate';
import { saveStockLevel, stockLevelAt } from '../shared-data';

export class StockLevelUpdateResource extends StockLevelUpdate {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(session: ServerSession): Promise<StockLevelUpdate.Outcome> {
    const caller = { repo: this.deps.repo, user: session.currentUser };
    const unitId = pathId(this.pathParams['unitId']);
    await assertUnit(caller, unitId);
    const level = await stockLevelAt(caller.repo, pathId(this.pathParams['productId']), unitId);
    if (!level) throw fail(StockLevelUpdate.Errors.NotFound, 'notFound.stock');
    const body = objectBody(this.body);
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
    return this.outcome({ level: saved });
  }
}
