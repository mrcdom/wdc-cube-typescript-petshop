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
import { exists, JsonQueryBuilder, selectOne, sql, type Column, type Condition, type Field, type JsonQuery, type SortField } from 'wdc-framework-sql';
import { QueryScope } from '../base/query_scope';
import { CategoryRepositoryImpl } from './category_repository_impl';
import { EN_CATEGORY_ATTRIBUTE, type EnCategoryAttribute } from './en_category_attribute';

export class CategoryAttributeMapping {
  static readonly QUERY: JsonQuery<CategoryAttribute, EnCategoryAttribute> = new JsonQueryBuilder<CategoryAttribute, EnCategoryAttribute>()
    .setAlias('cat')
    .setBeanFactory(() => new CategoryAttribute())
    .setTableFactory((alias) => EN_CATEGORY_ATTRIBUTE.as(alias))
    .setOrdering((t) => CategoryAttributeMapping.orderingOf(t))
    .addI32(
      'position',
      (b) => b.position,
      (b, v) => (b.position = v),
      (t) => t.POS,
    )
    .addStr(
      'name',
      (b) => b.name,
      (b, v) => (b.name = v),
      (t) => CategoryAttributeMapping.nameOf(t),
    )
    .lazy((qb) => {
      qb.addBeanField(
        'category',
        (b) => b.category,
        (b, v) => (b.category = v),
        CategoryRepositoryImpl.QUERY,
        (cq) => cq.where(cq.getChildTable().ID.eq(cq.getSuperTable().CATEGORY_ID)),
        (key) => key.addI64('id', (t) => t.CATEGORY_ID),
      );
    })
    .build();

  /** The list order. */
  static orderingOf(t: EnCategoryAttribute): SortField[] {
    return [t.POS.asc()];
  }

  /** The column of the request's language (none in English: the default one). */
  static ownColumn(t: EnCategoryAttribute): Column<string> | undefined {
    const { locale } = QueryScope.current();
    return locale === 'pt-BR' ? t.NAME_PT : locale === 'it-IT' ? t.NAME_IT : undefined;
  }

  /** Whether the row's category has a list in the request's language. */
  static languageHas(t: EnCategoryAttribute, own: (x: EnCategoryAttribute) => Column<string>): Condition {
    const x = EN_CATEGORY_ATTRIBUTE.as(`${t.qualifier}_lang`);
    return exists(selectOne().from(x).where(x.CATEGORY_ID.eq(t.CATEGORY_ID), own(x).isNotNull()));
  }

  /** The attribute in the request's language: the language's list when the category has one, otherwise the default. */
  static nameOf(t: EnCategoryAttribute): Field<string> {
    const own = CategoryAttributeMapping.ownColumn(t);
    if (!own) return t.NAME;
    const ownOf = (x: EnCategoryAttribute) => CategoryAttributeMapping.ownColumn(x)!;
    return sql<string>`CASE WHEN ${CategoryAttributeMapping.languageHas(t, ownOf)} THEN ${own} ELSE ${t.NAME} END`;
  }

  /** The rows in the language's list (the join condition of `Category.attributes`). */
  static inLanguage(t: EnCategoryAttribute): Condition {
    return CategoryAttributeMapping.nameOf(t).isNotNull();
  }
}
