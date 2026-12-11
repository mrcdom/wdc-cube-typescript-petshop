/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /stock` on the server: the (user's) unit stock with the product data, only the alerts or those of a
 * category and its descendants.
 */
import { StockQuery, type StockRow } from 'petshop-shared-api';
import { fetchAll, ProductCriteria, StockLevelCriteria } from 'petshop-backend-domain';
import { ProjectionValues } from 'wdc-framework-domain';
import type { ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { categoryAndDescendants, readCategoryTree, stockStatus } from '../shared-data';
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
    const rows: StockRow[] = [];
    // the products read once, with their supplier's name (one query), and the category tree (before, up to three reads
    // per stock level)
    const PV = ProjectionValues.INSTANCE;
    const projection = {
      id: PV.i64,
      sku: PV.str,
      name: PV.str,
      category: { id: PV.i64 },
      supplier: { id: PV.i64, name: PV.str },
      cost: PV.i32,
      price: PV.i32,
    };
    const [levels, products, tree] = await Promise.all([
      d.stock.list(new StockLevelCriteria().unitId().eq(unitId)),
      fetchAll(d.products, new ProductCriteria().withProjection(projection)),
      readCategoryTree(d),
    ]);
    const productById = new Map(
      products.map((p) => [
        p.id!,
        {
          sku: p.sku ?? '',
          name: p.name ?? '',
          categoryId: p.category?.id ?? 0,
          categoryName: tree.get(p.category?.id ?? 0)?.name ?? '',
          supplierId: p.supplier?.id ?? 0,
          supplierName: p.supplier?.name ?? '',
          cost: p.cost ?? 0,
          price: p.price ?? 0,
        },
      ]),
    );
    for (const level of levels) {
      const status = stockStatus(level);
      if (alert && status === 'ok') continue;
      const product = productById.get(level.productId);
      if (!product || (inCategory && !inCategory.has(product.categoryId))) continue;
      rows.push({
        ...level,
        sku: product.sku,
        productName: product.name,
        categoryId: product.categoryId,
        categoryName: product.categoryName,
        supplierId: product.supplierId,
        supplierName: product.supplierName,
        cost: product.cost,
        price: product.price,
        value: Math.max(0, level.quantity) * product.cost,
        status,
      });
    }
    return this.outcome({ rows });
  }
}
