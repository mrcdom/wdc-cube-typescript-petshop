/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /stock/movements` on the server: the unit's last 200 movements (of one product, or all).
 */
import { StockMovementQuery } from 'petshop-shared-api';
import { StockMovementCriteria, StockMovementOrderBy } from 'petshop-backend-domain';
import { requestedUnit } from '../../rest/params';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';
import { stockMovementOf } from '../shared-data';

export class StockMovementQueryImpl extends ApiImpl<StockMovementQuery> {
  constructor() {
    super(StockMovementQuery);
  }

  async execute(action: StockMovementQuery, session: ServerSession): Promise<StockMovementQuery.Outcome> {
    const caller = { repo: session.repo, user: session.currentUser };
    const unitId = await requestedUnit(caller, action.unit);
    const productId = action.product;
    // prettier-ignore
    const movements = await caller.repo.stockMovements.fetch(new StockMovementCriteria()
      .unitId().eq(unitId)
      .productId().eq(productId)
      .withOrderBy(StockMovementOrderBy.MOST_RECENT_FIRST)
      .withProjection(caller.repo.stockMovements.newProjection()), 0, 200);

    return action.outcome({ movements: movements.map(stockMovementOf) });
  }
}
