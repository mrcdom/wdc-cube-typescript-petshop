/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The reports of the catalog (`GET /reports/:name`, `report_table.ts`): the revenue over the category tree, the top
 * products within the top categories, the stock's value per category, and the products bought together with one. The
 * sums come from the analytics (`saleCategoryTotals`, `topProductsByCategory`, the products' sums) and the stock's
 * (`StockLevelRepository.totalsByProduct`).
 */
import { ReportErrors } from 'petshop-shared-api';
import { fetchAll, ProductCriteria, StockLevelCriteria } from 'petshop-backend-domain';
import { ProjectionValues } from 'wdc-persistence-domain';
import { fail } from '../../rest/resource';
import { memo, productNames } from '../shared-data';
import { readCategoryTree } from '../shared-data/category_rows';
import { categoryTree, paidSales, productSums, scopeOf, type ReportContext } from './report_mapping';

const PV = ProjectionValues.INSTANCE;

/** The top categories `top-products` shows, by revenue. */
const TOP_CATEGORIES = 8;
/** The products `top-products` shows within each category, by revenue. */
const TOP_PRODUCTS = 5;

/** `catalog`: the paid revenue over the category tree, the first products of each category. */
export async function catalogRevenue(ctx: ReportContext) {
  const scope = await scopeOf(ctx);
  const byProduct = new Map<number, number>();
  for (const [id, sums] of await productSums(ctx, scope, paidSales(scope))) byProduct.set(id, sums.revenue);
  // the catalog's names and categories, read whole once per request (≈2 000 of 2 243 products are sold: an IN of
  // the keys sold costs the same)
  const products = await memo(ctx.repo, 'reports:productCategories', async () => {
    // prettier-ignore
    const all = await fetchAll(ctx.repo.products, new ProductCriteria()
      .withProjection({ id: PV.i64, name: PV.str, category: { id: PV.i64 } }));
    return new Map(all.map((p) => [p.id!, { name: p.name ?? '', categoryId: p.category?.id }]));
  });
  const byCategory = new Map<number, { id: number; value: number }[]>();
  for (const [id, value] of byProduct) {
    const p = products.get(id);
    if (p?.categoryId != null) byCategory.set(p.categoryId, [...(byCategory.get(p.categoryId) ?? []), { id, value }]);
  }
  return {
    tree: await categoryTree(
      ctx,
      () => 0,
      (categoryId) =>
        (byCategory.get(categoryId) ?? [])
          .sort((a, b) => b.value - a.value)
          .slice(0, 8)
          .map((p) => ({ id: `p${p.id}`, name: products.get(p.id)!.name, value: p.value })),
    ),
  };
}

/** `top-products`: the top categories by revenue (with their distinct customers) and the first products of each. */
export async function topProducts(ctx: ReportContext) {
  const scope = await scopeOf(ctx);
  // the top categories by revenue (with their distinct customers), and the first products of each by revenue: a
  // top-N within each category, one aggregate
  const categories = (await ctx.repo.analytics.saleCategoryTotals(paidSales(scope))).slice(0, TOP_CATEGORIES);
  const products = await ctx.repo.analytics.topProductsByCategory(paidSales(scope), TOP_PRODUCTS);
  const tree = await readCategoryTree(ctx.repo);
  const names = await productNames(
    ctx.repo,
    products.map((p) => p.productId),
  );
  const children = categories.map((c) => ({
    id: `c${c.categoryId}`,
    name: ctx.i18n.t('reports.topCategory', { name: tree.get(c.categoryId)?.name ?? '', customers: c.customers }),
    value: c.revenue,
    children: products
      .filter((p) => p.categoryId === c.categoryId)
      .map((p) => ({ id: `p${p.productId}`, name: names.get(p.productId) ?? '', value: p.revenue })),
  }));
  return { tree: { id: 'root', name: ctx.i18n.t('reports.topProducts'), value: children.reduce((sum, c) => sum + c.value, 0), children } };
}

/** `stock-value`: the value of the stock (Σ max(0, quantity) × cost) over the category tree. */
export async function stockValue(ctx: ReportContext) {
  const scope = await scopeOf(ctx);
  const values = new Map<number, number>();
  // prettier-ignore
  const costs = await fetchAll(ctx.repo.products, new ProductCriteria()
    .withProjection({ id: PV.i64, category: { id: PV.i64 }, cost: PV.i32 }));
  const products = new Map(costs.map((p) => [p.id!, { categoryId: p.category?.id as number, cost: p.cost ?? 0 }]));
  // the stock that holds value, summed per product over the units (Σ max(0, quantity) × cost per category)
  for (const totals of await ctx.repo.stock.totalsByProduct(new StockLevelCriteria().unitId().in(scope.units))) {
    const p = products.get(totals.productId);
    if (p) values.set(p.categoryId, (values.get(p.categoryId) ?? 0) + totals.positive * p.cost);
  }
  return { tree: await categoryTree(ctx, (id) => values.get(id) ?? 0) };
}

/** `bought-together`: the products on the sales of one product (by default, the one on most item lines). */
export async function boughtTogether(ctx: ReportContext) {
  const scope = await scopeOf(ctx, '90d');
  let productId = ctx.params.product;
  if (productId === undefined) {
    // the product on most item lines (ties: the first to appear)
    const counts = await productSums(ctx, scope, paidSales(scope));
    productId = [...counts].sort((a, b) => b[1].lines - a[1].lines)[0]?.[0];
  }
  // prettier-ignore
  const found = productId === undefined ? null : await ctx.repo.products.fetchById(productId, { id: PV.i64, name: PV.str });
  const center = found && { id: found.id!, name: found.name ?? '' };
  if (!center) throw fail(ReportErrors.ProductNotFound, 'notFound.product');
  // the item lines of the other products in the sales that have the center product
  const together = new Map<number, number>();
  for (const [id, sums] of await productSums(ctx, scope, paidSales(scope).productId().eq(center.id))) if (id !== center.id) together.set(id, sums.lines);
  const top = [...together].sort((a, b) => b[1] - a[1]).slice(0, 12);
  const names = await productNames(
    ctx.repo,
    top.map(([id]) => id),
  );
  return {
    nodes: [{ id: center.id, name: center.name, center: true }, ...top.map(([id]) => ({ id, name: names.get(id) ?? '', center: false }))],
    links: top.map(([id, weight]) => ({ source: center.id, target: id, weight })),
  };
}
