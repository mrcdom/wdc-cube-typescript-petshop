/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `GET /produtos` no servidor: as linhas de todos os produtos para a unidade (ou todas), em cache até o catálogo ou
 * o estoque mudar, filtradas, ordenadas e paginadas.
 */
import { CatalogErrors, ProductQuery, type ProductRow } from 'petshop-shared-api';
import { ProductCriteria } from 'petshop-backend-domain';
import { textFilter, type Sortable } from '../../query';
import { fail, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { categoryAndDescendants, memo, productRowsOf } from '../shared-data';
import { assertUnit, queryChoice, queryId, queryPage, queryText } from '../../rest/params';

const PRODUCT_SORT: Sortable<ProductRow> = {
  id: (r) => r.id,
  sku: (r) => r.sku,
  name: (r) => r.name,
  categoryName: (r) => r.categoryName,
  price: (r) => r.price,
  cost: (r) => r.cost,
  stock: (r) => r.stock,
  supplierName: (r) => r.supplierName,
  active: (r) => r.active,
};

const STOCK_FILTERS = ['ok', 'low', 'out_of_stock', 'alert'] as const;

/** Faixa de preço `a..b` em reais (como o endereço leva), em centavos. */
function readPriceRange(raw: string | undefined): [number, number] | undefined {
  if (!raw) return undefined;
  const match = /^(\d{1,7}(?:\.\d{1,2})?)\.\.(\d{1,7}(?:\.\d{1,2})?)$/.exec(raw);
  if (!match || Number(match[1]) > Number(match[2])) throw fail(CatalogErrors.PriceRange, 'catalog.priceRange');
  return [Math.round(Number(match[1]) * 100), Math.round(Number(match[2]) * 100)];
}

export class ProductQueryResource extends ProductQuery {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(session: ServerSession): Promise<ProductQuery.Outcome> {
    const caller = { data: this.deps.data, user: session.currentUser };
    const d = caller.data;
    const query = this.queryParams;
    const unitId = queryId(query, 'unidade');
    if (unitId !== undefined) await assertUnit(caller, unitId);
    const categoryId = queryId(query, 'categoria');
    const inCategory = categoryId === undefined ? undefined : await categoryAndDescendants(d, categoryId);
    const tags = (queryText(query, 'tags') ?? '').split(',').filter(Boolean);
    const range = readPriceRange(queryText(query, 'preco'));
    const stock = queryChoice(query, 'estoque', STOCK_FILTERS);
    const active = queryText(query, 'active');
    const supplierId = queryId(query, 'fornecedor');
    const search = textFilter<ProductRow>(queryText(query, 'q'), (r) => `${r.name} ${r.sku} ${r.ean} ${r.categoryName}`);
    // em cache até o catálogo ou o estoque mudar
    const all = await memo(d, `produtos:${unitId ?? 'todas'}`, [d.products, d.stock, d.categories, d.suppliers], async () =>
      productRowsOf(d, await d.products.list(new ProductCriteria()), unitId),
    );
    const rows = all.filter(
      (r) =>
        (!inCategory || inCategory.has(r.categoryId)) &&
        tags.every((t) => r.tags.includes(t)) &&
        (!range || (r.price >= range[0] && r.price <= range[1])) &&
        (!stock || (stock === 'alert' ? r.stockStatus !== 'ok' : r.stockStatus === stock)) &&
        (active === undefined || r.active === (active === '1' || active === 'true')) &&
        (supplierId === undefined || r.supplierId === supplierId) &&
        (!search || search(r)),
    );
    return this.outcome({ page: queryPage(query, rows, PRODUCT_SORT, [{ field: 'name', desc: false }]) });
  }
}
