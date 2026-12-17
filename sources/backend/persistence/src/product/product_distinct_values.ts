/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The products' domains over SQL (`ProductListRepository.distinctValues`), by the rules every backend reads them by
 * (`DistinctValuesRule`):
 *
 * - `name` and `sku`: the framework's `distinctValues` over the mapping (the name in the query's language);
 * - `categoryId`: the category's key, grouped by the framework's `aggregate` (the mapping reads the category as a
 *   relation, not as a scalar field);
 * - `tags`: a statement of its own, each element of the JSON list (`jsonb_array_elements_text`) of the products the
 *   criteria select, grouped — the framework reads no domain of a JSON value.
 */
import { InvalidRequestException, DistinctValuesRule, type DistinctValue, type DistinctValues, type DistinctValuesOptions } from 'wdc-persistence-domain';
import { condition, Measure, QueryContext, select, sql, type QueryOptions, type SqlExecutor } from 'wdc-persistence-sql';
import { PRODUCT_DISTINCT_FIELDS, type ProductCriteria, type ProductDistinctField } from 'petshop-backend-domain';
import { EN_PRODUCT, type EnProduct } from './en_product';
import { ProductRepositoryImpl } from './product_repository_impl';

/** The values of a field of the products' domains under the criteria, with the query's options (the ambient, the executor). */
export async function productDistinctValues(
  field: string,
  criteria: ProductCriteria | null | undefined,
  options: DistinctValuesOptions,
  query: QueryOptions & { executor: SqlExecutor },
): Promise<DistinctValues> {
  if (!PRODUCT_DISTINCT_FIELDS.includes(field as ProductDistinctField)) {
    throw new InvalidRequestException(`distinct values of products.${field}: only ${PRODUCT_DISTINCT_FIELDS.join(', ')}`);
  }
  const where = (t: EnProduct, ctx: QueryContext) => ProductRepositoryImpl.conditions(t, criteria, ctx);
  switch (field as ProductDistinctField) {
    case 'name':
    case 'sku':
      return ProductRepositoryImpl.QUERY.distinctValues(field as 'name' | 'sku', (t, q, ctx) => q.where(where(t, ctx)), { ...options, ...query });
    case 'categoryId':
      return categoryValues(where, options, query);
    case 'tags':
      return tagValues(where, options, query);
  }
}

/** The categories' keys: grouped by the column (every product has a category: no blank). */
async function categoryValues(
  where: (t: EnProduct, ctx: QueryContext) => ReturnType<typeof ProductRepositoryImpl.conditions>,
  options: DistinctValuesOptions,
  query: QueryOptions,
): Promise<DistinctValues> {
  const checked = DistinctValuesRule.check(options);
  if (checked.text !== undefined) throw new InvalidRequestException('distinct values of products.categoryId by a text need a text field');
  const size = DistinctValuesRule.candidates(checked.limit);
  const rows = await ProductRepositoryImpl.QUERY.aggregate(
    {
      groupBy: { v: (t: EnProduct) => t.CATEGORY_ID },
      measures: { n: Measure.count<EnProduct>() },
      where: (t, q, ctx) => q.where(where(t, ctx), t.CATEGORY_ID.isNotNull()),
      orderBy: [{ by: 'v' }],
      limit: size + 1,
    },
    query,
  );
  const values = rows.slice(0, size).map((r): DistinctValue => ({ value: Number(r['v']), count: Number(r['n']) }));
  return DistinctValuesRule.answer(values, checked, rows.length > size);
}

/**
 * The tags: each element of the list of the products the conditions select, counted once per product (a list holds a
 * tag once); the blank, the products with an empty list. With a text, the tags that have it (folded, `wdc_fold`).
 */
async function tagValues(
  where: (t: EnProduct, ctx: QueryContext) => ReturnType<typeof ProductRepositoryImpl.conditions>,
  options: DistinctValuesOptions,
  query: QueryOptions & { executor: SqlExecutor },
): Promise<DistinctValues> {
  const checked = DistinctValuesRule.check(options);
  if (checked.text === '') return { values: [], more: false };
  const size = DistinctValuesRule.candidates(checked.limit);
  const ctx = new QueryContext(undefined, query.ambient);
  const t = EN_PRODUCT.as('pt');
  // the select takes the joins the conditions ask for (the unit's level)
  const products = ctx.attachJoins(select(sql`jsonb_array_elements_text(${t.TAGS})`.as('tag')).from(t), t).where(where(t, ctx));
  const inner = products.toSql();
  const params: unknown[] = [...inner.params];
  const like = checked.text === undefined ? '' : ` WHERE wdc_fold(e.tag) LIKE $${params.push(`%${checked.text.replace(/[\\%_]/g, (ch) => `\\${ch}`)}%`)}`;
  const statement = `SELECT e.tag AS v, count(*) AS n FROM (${inner.sql}) AS e${like} GROUP BY e.tag ORDER BY e.tag LIMIT ${size + 1}`;
  const rows = (await query.executor.query(statement, params)).rows;
  const values = rows.slice(0, size).map((r): DistinctValue => ({ value: String(r['v']), count: Number(r['n']) }));
  if (checked.blank) {
    // prettier-ignore
    const [blank] = await ProductRepositoryImpl.QUERY.aggregate(
      { measures: { n: Measure.count<EnProduct>() }, where: (p, q, c) => q.where(where(p, c), condition`jsonb_array_length(${p.TAGS}) = 0`) },
      query,
    );
    const count = Number(blank?.['n'] ?? 0);
    if (count > 0) values.unshift({ value: null, count });
  }
  return DistinctValuesRule.answer(values, checked, rows.length > size);
}
