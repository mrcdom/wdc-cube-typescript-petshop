/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `GET /estoque/movimentos` no servidor: os últimos 200 movimentos da unidade (de um produto, ou todos).
 */
import { StockMovementQuery } from 'petshop-shared-api';
import { StockMovementCriteria } from 'petshop-backend-domain';
import type { ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { queryId, queryUnit } from '../../rest/params';

export class StockMovementQueryResource extends StockMovementQuery {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(session: ServerSession): Promise<StockMovementQuery.Outcome> {
    const caller = { data: this.deps.data, user: session.currentUser };
    const unitId = await queryUnit(caller, this.queryParams);
    const productId = queryId(this.queryParams, 'produto');
    const criteria = new StockMovementCriteria().unitId().eq(unitId);
    if (productId !== undefined) criteria.productId().eq(productId);
    const list = await caller.data.stockMovements.list(criteria);
    return this.outcome({ movements: list.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 200) });
  }
}
