/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /stock` on the server: the (user's) unit stock with the product data, only the alerts or those of a
 * category and its descendants.
 */
import { StockQuery, type StockRow } from 'petshop-shared-api';
import { CategoryCriteria, fetchAll, StockLevelCriteria, SupplierCriteria } from 'petshop-backend-domain';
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
    // one query: the unit's levels (only the alerts, only the category's) with the product's data (the row
    // projection); the categories' and suppliers' names from their short lists
    const criteria = new StockLevelCriteria().unitId().eq(unitId);
    if (alert) criteria.alert().eq(true);
    if (inCategory) criteria.categoryId().in([...inCategory]);
    const [levels, categories, suppliers] = await Promise.all([
      fetchAll(d.stock, criteria.withProjection(stockRowProjection())),
      d.categories.list(new CategoryCriteria()),
      d.suppliers.list(new SupplierCriteria()),
    ]);
    const categoryName = new Map(categories.map((c) => [c.id, c.name]));
    const supplierName = new Map(suppliers.map((s) => [s.id, s.name]));
    const rows: StockRow[] = levels.filter((level) => level.product?.sku != null).map((level) => stockRowOf(level, categoryName, supplierName));
    return this.outcome({ rows });
  }
}
