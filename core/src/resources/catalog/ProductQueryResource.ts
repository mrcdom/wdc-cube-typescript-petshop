/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `GET /produtos` no servidor: as linhas de todos os produtos para a unidade (ou todas), em cache até o catálogo ou
 * o estoque mudar, filtradas, ordenadas e paginadas.
 */
import { CatalogErrors, ProductQuery, type ProductRow } from 'petshop-api';
import { ProductCriteria } from '../../data/criteria';
import { textFilter, type Sortable } from '../../query';
import { fail, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { assertUnit } from '../../route';
import { categoryAndDescendants, memo, productRowsOf } from '../shared-data';
import { pageOf, queryChoiceOf, queryIdOf, queryText } from './params';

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

const STOCK_FILTERS = ['ok', 'baixo', 'zerado', 'alerta'] as const;

/** Faixa de preço `a..b` em reais (como o endereço leva), em centavos. */
function readPriceRange(raw: string | null): [number, number] | undefined {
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
    const unitId = queryIdOf(query, 'unidade');
    if (unitId !== undefined) await assertUnit(caller, unitId);
    const categoryId = queryIdOf(query, 'categoria');
    const inCategory = categoryId === undefined ? undefined : await categoryAndDescendants(d, categoryId);
    const tags = (queryText(query, 'tags') ?? '').split(',').filter(Boolean);
    const range = readPriceRange(queryText(query, 'preco'));
    const stock = queryChoiceOf(query, 'estoque', STOCK_FILTERS);
    const active = queryText(query, 'ativo');
    const supplierId = queryIdOf(query, 'fornecedor');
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
        (!stock || (stock === 'alerta' ? r.stockStatus !== 'ok' : r.stockStatus === stock)) &&
        (active === null || active === '' || r.active === (active === '1' || active === 'true')) &&
        (supplierId === undefined || r.supplierId === supplierId) &&
        (!search || search(r)),
    );
    return this.outcome({ page: pageOf(query, rows, PRODUCT_SORT, [{ field: 'name', desc: false }]) });
  }
}
