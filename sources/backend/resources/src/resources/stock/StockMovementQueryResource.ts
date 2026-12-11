/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /stock/movements` on the server: the unit's last 200 movements (of one product, or all).
 */
import { StockMovementQuery } from 'petshop-shared-api';
import { StockMovementCriteria, StockMovementOrderBy } from 'petshop-backend-domain';
import type { ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { queryId, queryUnit } from '../../rest/params';
import { stockMovementOf } from '../shared-data';

export class StockMovementQueryResource extends StockMovementQuery {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(session: ServerSession): Promise<StockMovementQuery.Outcome> {
    const caller = { repo: this.deps.repo, user: session.currentUser };
    const unitId = await queryUnit(caller, this.queryParams);
    const productId = queryId(this.queryParams, 'product');
    const criteria = new StockMovementCriteria().unitId().eq(unitId).withOrderBy(StockMovementOrderBy.MOST_RECENT_FIRST);
    if (productId !== undefined) criteria.productId().eq(productId);
    const movements = await caller.repo.stockMovements.fetch(criteria.withProjection(caller.repo.stockMovements.newProjection()), 0, 200);
    return this.outcome({ movements: movements.map(stockMovementOf) });
  }
}
