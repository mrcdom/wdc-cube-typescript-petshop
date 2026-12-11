/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /stock` on the server: the (user's) unit stock with the product data, only the alerts or those of a
 * category and its descendants.
 */
import { StockQuery, type StockRow } from 'petshop-shared-api';
import { fetchAll, StockLevelCriteria } from 'petshop-backend-domain';
import type { ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { categoryAndDescendants, stockRowOf, stockRowProjection } from '../shared-data';
import { queryId, queryText, queryUnit } from '../../rest/params';

export class StockQueryResource extends StockQuery {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(session: ServerSession): Promise<StockQuery.Outcome> {
    const caller = { repo: this.deps.repo, user: session.currentUser };
    const d = caller.repo;
    const query = this.queryParams;
    const unitId = await queryUnit(caller, query);
    const alert = queryText(query, 'alert') === '1' || queryText(query, 'alert') === 'true';
    const categoryId = queryId(query, 'category');
    const inCategory = categoryId === undefined ? undefined : await categoryAndDescendants(d, categoryId);
    // one query: the unit's levels with the product, its category's and supplier's names (the row projection)
    const levels = await fetchAll(d.stock, new StockLevelCriteria().unitId().eq(unitId).withProjection(stockRowProjection()));
    const rows: StockRow[] = [];
    for (const level of levels) {
      if (level.product?.sku == null) continue;
      const row = stockRowOf(level);
      if (alert && row.status === 'ok') continue;
      if (inCategory && !inCategory.has(row.categoryId)) continue;
      rows.push(row);
    }
    return this.outcome({ rows });
  }
}
