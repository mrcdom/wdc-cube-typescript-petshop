/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The products' criteria → conditions over a table instance (`ProductRepositoryImpl.conditions`): the columns, the
 * name in the request's language, the tags in the JSON list, the words searched in the texts the database generates,
 * and the derived stock's status and alert (of the criteria's unit, or of every unit: `product_stock_sql.ts`).
 */
import type { ProductCriteria } from 'petshop-backend-domain';
import { Words } from 'wdc-persistence-domain';
import { and, condition, CriterionTranslator, noCondition, or, select, sql, type Condition, type Field, type QueryContext } from 'wdc-persistence-sql';
import { translated, translatedOf } from '../base/translated_columns';
import { EN_CATEGORY } from '../category/en_category';
import type { EnProduct } from './en_product';
import { categorySearchOf, nameOf, nameSearchOf } from './product_columns';
import { stockStatus } from './product_stock_sql';

/** The products' criteria → conditions over a table instance. */
export class ProductConditions {
  constructor(
    readonly t: EnProduct,
    readonly ctx: QueryContext,
  ) {}

  apply(criteria: ProductCriteria | null | undefined): Condition {
    if (criteria == null) return noCondition();
    const t = this.t;
    return CriterionTranslator.and([
      CriterionTranslator.translate(t.ID, criteria.productId()),
      CriterionTranslator.translate(t.CATEGORY_ID, criteria.categoryId()),
      CriterionTranslator.translate(t.SUPPLIER_ID, criteria.supplierId()),
      CriterionTranslator.translate(t.SKU, criteria.sku()),
      CriterionTranslator.translate(t.EAN, criteria.ean()),
      // the name in the request's language (as it reads)
      criteria.name().isSet() ? CriterionTranslator.translate(translated(nameOf(t), this.ctx), criteria.name()) : null,
      CriterionTranslator.translate(t.ACTIVE, criteria.active()),
      CriterionTranslator.translate(t.PRICE, criteria.price()),
      this.tags(criteria.tags()),
      this.search(criteria.search()),
      // derived: the stock's status and alert, of the criteria's unit (the query's ambient: its level, joined) or of
      // every unit (the stored totals)
      criteria.stockStatus().isSet() ? CriterionTranslator.translate(this.stockStatus(), criteria.stockStatus()) : null,
      criteria.alert().isSet() ? CriterionTranslator.translate(sql<boolean>`(${this.stockStatus()} <> 'ok')`, criteria.alert()) : null,
      CriterionTranslator.anyOf(criteria.anyOf() as ProductCriteria[], (group) => this.apply(group)),
    ]);
  }

  stockStatus(): Field<string> {
    return stockStatus(this.t, this.ctx);
  }

  /** Each requested tag in the JSON list (`@>`), all of them (`or()`: any). */
  tags(criterion: ReturnType<ProductCriteria['tags']>): Condition | null {
    if (!criterion.isSet()) return null;
    const each = criterion.values().map((tag) => condition`${this.t.TAGS} @> ${JSON.stringify([tag])}::jsonb`);
    return criterion.disjunctive() ? or(...each) : and(...each);
  }

  /**
   * Each word in the search text the database generates of the name (in the query's language), of the SKU, of the EAN
   * or of the category's name (in the language); all of them (`or()`: any). The word is folded here by the rule the
   * database folds the texts with (`Words.fold` is `wdc_fold`): a plain parameter, not a function evaluated per row.
   */
  search(criterion: ReturnType<ProductCriteria['search']>): Condition | null {
    if (!criterion.isSet()) return null;
    const { t, ctx } = this;
    const each = criterion.values().map((text) => {
      const word = Words.fold(text);
      const c = EN_CATEGORY.as(ctx.alias('wc'));
      const categories = select(c.ID)
        .from(c)
        .where(condition`strpos(${translatedOf(categorySearchOf(c), ctx)}, ${word}) > 0`);
      return or(
        condition`strpos(${translatedOf(nameSearchOf(t), ctx)}, ${word}) > 0`,
        condition`strpos(${t.SKU_SEARCH}, ${word}) > 0`,
        condition`strpos(${t.EAN_SEARCH}, ${word}) > 0`,
        t.CATEGORY_ID.in(categories),
      );
    });
    return criterion.disjunctive() ? or(...each) : and(...each);
  }
}
