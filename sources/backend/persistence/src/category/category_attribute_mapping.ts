/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of a category's attributes (child table `category_attributes`, owned by the category: no repository of
 * its own; read through the category's projection, written by `CategoryRepositoryImpl` in cascade).
 *
 * The attributes are a translatable **list**: each language has its own list (one column per language, by position),
 * and a language without a list of its own sees the default one. So the language is chosen per category, not per row:
 * when any row of the category has the language's column, the list is that column's values; otherwise, the default
 * column's (`languageHas`). The rows where the chosen column is empty are not in the list (a shorter list).
 */
import { CategoryAttribute } from 'petshop-backend-domain';
import {
  exists,
  JsonQueryBuilder,
  selectOne,
  sql,
  type Column,
  type Condition,
  type Field,
  type JsonQuery,
  type QueryContext,
  type SortField,
} from 'wdc-persistence-sql';
import { CategoryRepositoryImpl } from './category_repository_impl';
import { EN_CATEGORY_ATTRIBUTE, type EnCategoryAttribute } from './en_category_attribute';

export class CategoryAttributeMapping {
  // prettier-ignore
  static readonly QUERY: JsonQuery<CategoryAttribute, EnCategoryAttribute> = new JsonQueryBuilder<CategoryAttribute, EnCategoryAttribute>()
    .setAlias('cat')
    .setBeanFactory(() => new CategoryAttribute())
    .setTableFactory((alias) => EN_CATEGORY_ATTRIBUTE.as(alias))
    .setOrdering((t) => CategoryAttributeMapping.orderingOf(t))
    .addI32('position', (t) => t.POS)
    .addStr('name',     (t, ctx) => CategoryAttributeMapping.nameOf(t, ctx))
    .lazy((qb) => qb
      .addBeanField('category', CategoryRepositoryImpl, (cq) => cq.child.ID.eq(cq.parent.CATEGORY_ID), (k) => k.addI64('id', (t) => t.CATEGORY_ID)))
    .build();

  /** The list order. */
  static orderingOf(t: EnCategoryAttribute): SortField[] {
    return [t.POS.asc()];
  }

  /** The column of the query's language (none in English: the default one). */
  static ownColumn(t: EnCategoryAttribute, ctx: QueryContext): Column<string | null> | undefined {
    const { locale } = ctx.ambient;
    return locale === 'pt-BR' ? t.NAME_PT : locale === 'it-IT' ? t.NAME_IT : undefined;
  }

  /** Whether the row's category has a list in the query's language. */
  static languageHas(t: EnCategoryAttribute, own: (x: EnCategoryAttribute) => Column<string | null>): Condition {
    const x = EN_CATEGORY_ATTRIBUTE.as(`${t.qualifier}_lang`);
    return exists(selectOne().from(x).where(x.CATEGORY_ID.eq(t.CATEGORY_ID), own(x).isNotNull()));
  }

  /** The attribute in the query's language: the language's list when the category has one, otherwise the default. */
  static nameOf(t: EnCategoryAttribute, ctx: QueryContext): Field<string | null> {
    const own = CategoryAttributeMapping.ownColumn(t, ctx);
    if (!own) return t.NAME;
    const ownOf = (x: EnCategoryAttribute) => CategoryAttributeMapping.ownColumn(x, ctx)!;
    return sql<string | null>`CASE WHEN ${CategoryAttributeMapping.languageHas(t, ownOf)} THEN ${own} ELSE ${t.NAME} END`;
  }

  /** The rows in the language's list (the join condition of `Category.attributes`). */
  static inLanguage(t: EnCategoryAttribute, ctx: QueryContext): Condition {
    return CategoryAttributeMapping.nameOf(t, ctx).isNotNull();
  }
}
