/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * TEMPORARY: subject not converted yet. The read mapping of the categories, for the relations of the converted
 * subjects (`Product.category`, read by the stock): the categories' repository is still the generic one, and this
 * mapping moves into `CategoryRepositoryImpl` when the catalog subject converts (plan-repositories, phase 2).
 */
import { Category, CategoryCriteria } from 'petshop-backend-domain';
import {
  CriterionTranslator,
  JsonQueryBuilder,
  noCondition,
  type Condition,
  type JsonChildQueryBuilder,
  type JsonQuery,
  type SortField,
} from 'wdc-framework-sql';
import { SqlRepositoryBase, type TranslatedColumns } from '../base/sql_repository_base';
import { EN_CATEGORY, type EnCategory } from './en_category';

const nameOf = (t: EnCategory): TranslatedColumns => [t.NAME, t.NAME_PT, t.NAME_IT];

export class CategoryMapping {
  static readonly QUERY: JsonQuery<Category, EnCategory> = new JsonQueryBuilder<Category, EnCategory>()
    .setAlias('ca')
    .setBeanFactory(() => new Category())
    .setTableFactory((alias) => EN_CATEGORY.as(alias))
    .setOrdering((t, criteria) => CategoryMapping.orderingOf(t, criteria))
    .addI64(
      'id',
      (b) => b.id,
      (b, v) => (b.id = v),
      (t) => t.ID,
    )
    .addStr(
      'name',
      (b) => b.name,
      (b, v) => (b.name = v),
      (t) => SqlRepositoryBase.translated(nameOf(t)),
    )
    .build();

  static orderingOf(t: EnCategory, _criteria: unknown): SortField[] {
    return [t.ID.asc()];
  }

  static applyConditions(cq: JsonChildQueryBuilder<unknown, EnCategory>): Condition {
    return cq.criteria instanceof CategoryCriteria ? CategoryMapping.conditions(cq.getChildTable(), cq.criteria) : noCondition();
  }

  static conditions(t: EnCategory, criteria: CategoryCriteria | null | undefined): Condition {
    if (criteria == null) return noCondition();
    return CriterionTranslator.and([
      CriterionTranslator.translate(t.ID, criteria.categoryId()),
      CriterionTranslator.translate(t.PARENT_ID, criteria.parentId()),
      CriterionTranslator.anyOf(criteria.anyOf() as CategoryCriteria[], (group) => CategoryMapping.conditions(t, group)),
    ]);
  }
}
