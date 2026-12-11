/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of a category's relations with other categories (child table `category_relations`, owned by the
 * category: no repository of its own; read through the category's projection, written by `CategoryRepositoryImpl` in
 * cascade).
 */
import { CategoryRelation } from 'petshop-backend-domain';
import { JsonQueryBuilder, type JsonQuery, type SortField } from 'wdc-framework-sql';
import { CategoryRepositoryImpl } from './category_repository_impl';
import { EN_CATEGORY_RELATION, type EnCategoryRelation } from './en_category_relation';

const kindOf = (text: string) => (text === 'is_a' || text === 'compatible_with' ? text : null);

export class CategoryRelationMapping {
  static readonly QUERY: JsonQuery<CategoryRelation, EnCategoryRelation> = new JsonQueryBuilder<CategoryRelation, EnCategoryRelation>()
    .setAlias('crl')
    .setBeanFactory(() => new CategoryRelation())
    .setTableFactory((alias) => EN_CATEGORY_RELATION.as(alias))
    .setOrdering((t) => CategoryRelationMapping.orderingOf(t))
    .addI32(
      'position',
      (b) => b.position,
      (b, v) => (b.position = v),
      (t) => t.POS,
    )
    .addEnm(
      'kind',
      (b) => b.kind,
      (b, v) => (b.kind = v),
      'is_a',
      kindOf,
      (t) => t.KIND,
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
      qb.addBeanField(
        'target',
        (b) => b.target,
        (b, v) => (b.target = v),
        CategoryRepositoryImpl.QUERY,
        (cq) => cq.where(cq.getChildTable().ID.eq(cq.getSuperTable().TARGET_ID), CategoryRepositoryImpl.applyConditions(cq)),
        (key) => key.addI64('id', (t) => t.TARGET_ID),
      );
    })
    .build();

  /** The list order. */
  static orderingOf(t: EnCategoryRelation): SortField[] {
    return [t.POS.asc()];
  }
}
