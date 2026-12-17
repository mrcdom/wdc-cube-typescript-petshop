/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /stock` on the server: the (user's) unit stock with the product data, only the alerts or those of a
 * category and its descendants.
 */
import { StockQuery, type StockRow } from 'petshop-shared-api';
import { fetchAll, ProductCriteria, StockLevelCriteria, type Product } from 'petshop-backend-domain';
import { ProjectionValues } from 'wdc-persistence-domain';
import { requestedUnit } from '../../rest/params';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';
import { categoryAndDescendants, readCategoryTree, stockLevelProjection, stockRowOf, supplierNames } from '../shared-data';

const PV = ProjectionValues.INSTANCE;

export class StockQueryImpl extends ApiImpl<StockQuery> {
  constructor() {
    super(StockQuery);
  }

  async execute(action: StockQuery, session: ServerSession): Promise<StockQuery.Outcome> {
    const caller = { repo: session.repo, user: session.currentUser };
    const d = caller.repo;
    const unitId = await requestedUnit(caller, action.unit);
    const alert = action.alertsOnly === true;
    const categoryId = action.category;
    const inCategory = categoryId === undefined ? undefined : await categoryAndDescendants(d, categoryId);
    // one query: the unit's levels (only the alerts, only the category's) with the product's data and the keys of its
    // category and supplier; the categories' and suppliers' names from their short lists
    // prettier-ignore
    const product: Product = {
      id:       PV.i64,
      sku:      PV.str,
      name:     PV.str,
      cost:     PV.i32,
      price:    PV.i32,
      category: { id: PV.i64 },
      supplier: { id: PV.i64 },
    };
    // prettier-ignore
    const [levels, tree, supplierName] = await Promise.all([
      fetchAll(d.stock, new StockLevelCriteria()
        .unitId().eq(unitId)
        .alert().eq(alert ? true : undefined)
        .withProjection({
          ...stockLevelProjection(),
          // the category's: the relation filtered by the products' criteria (the levels whose product matches)
          product: inCategory ? PV.filtered(product, new ProductCriteria().categoryId().in([...inCategory])) : product,
        })),
      readCategoryTree(d),
      supplierNames(d),
    ]);
    const categoryName = new Map([...tree].map(([id, c]) => [id, c.name]));
    const rows: StockRow[] = levels.filter((level) => level.product?.sku != null).map((level) => stockRowOf(level, categoryName, supplierName));
    return action.outcome({ rows });
  }
}
