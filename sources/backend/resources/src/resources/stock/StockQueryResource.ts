/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `GET /estoque` no servidor: o estoque da unidade (do usuário) com os dados do produto, só os alertas ou de uma
 * categoria e descendentes.
 */
import { StockQuery, type StockRow } from 'petshop-shared-api';
import { CategoryCriteria, ProductCriteria, StockLevelCriteria, SupplierCriteria } from 'petshop-backend-domain';
import type { ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { categoryAndDescendants, stockStatus } from '../shared-data';
import { queryId, queryText, queryUnit } from '../../rest/params';

export class StockQueryResource extends StockQuery {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(session: ServerSession): Promise<StockQuery.Outcome> {
    const caller = { data: this.deps.data, user: session.currentUser };
    const d = caller.data;
    const query = this.queryParams;
    const unitId = await queryUnit(caller, query);
    const alert = queryText(query, 'alerta') === '1' || queryText(query, 'alerta') === 'true';
    const categoryId = queryId(query, 'categoria');
    const inCategory = categoryId === undefined ? undefined : await categoryAndDescendants(d, categoryId);
    const rows: StockRow[] = [];
    // produtos, categorias e fornecedores lidos uma vez (antes, até três leituras por nível de estoque)
    const [levels, products, categories, suppliers] = await Promise.all([
      d.stock.list(new StockLevelCriteria().unitId().eq(unitId)),
      d.products.list(new ProductCriteria()),
      d.categories.list(new CategoryCriteria()),
      d.suppliers.list(new SupplierCriteria()),
    ]);
    const productById = new Map(products.map((p) => [p.id, p]));
    const categoryName = new Map(categories.map((c) => [c.id, c.name]));
    const supplierName = new Map(suppliers.map((s) => [s.id, s.name]));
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
        categoryName: categoryName.get(product.categoryId) ?? '',
        supplierId: product.supplierId,
        supplierName: supplierName.get(product.supplierId) ?? '',
        cost: product.cost,
        price: product.price,
        value: Math.max(0, level.quantity) * product.cost,
        status,
      });
    }
    return this.outcome({ rows });
  }
}
