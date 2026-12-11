/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of a category's relations with other categories (child table `category_relations`, owned by the
 * category: no repository of its own; read through the category's projection, written by `CategoryRepositoryImpl` in
 * cascade).
 */
import { CATEGORY_RELATION_KINDS, CategoryRelation } from 'petshop-backend-domain';
import { JsonQueryBuilder, type JsonQuery, type SortField } from 'wdc-framework-sql';
import { CategoryRepositoryImpl } from './category_repository_impl';
import { EN_CATEGORY_RELATION, type EnCategoryRelation } from './en_category_relation';

const kindOf = (text: string) => (text === 'is_a' || text === 'compatible_with' ? text : null);

export class CategoryRelationMapping {
  // prettier-ignore
  static readonly QUERY: JsonQuery<CategoryRelation, EnCategoryRelation> = new JsonQueryBuilder<CategoryRelation, EnCategoryRelation>()
    .setAlias('crl')
    .setBeanFactory(() => new CategoryRelation())
    .setTableFactory((alias) => EN_CATEGORY_RELATION.as(alias))
    .setOrdering((t) => CategoryRelationMapping.orderingOf(t))
    .addI32('position', (t) => t.POS)
    .addEnm('kind',     CATEGORY_RELATION_KINDS, (t) => t.KIND)
    .lazy((qb) => qb
      .addBeanField('category', CategoryRepositoryImpl.QUERY, (cq) => cq.child.ID.eq(cq.parent.CATEGORY_ID), CategoryRepositoryImpl.applyConditions, (k) => k.addI64('id', (t) => t.CATEGORY_ID))
      .addBeanField('target',   CategoryRepositoryImpl.QUERY, (cq) => cq.child.ID.eq(cq.parent.TARGET_ID),   CategoryRepositoryImpl.applyConditions, (k) => k.addI64('id', (t) => t.TARGET_ID)))
    .build();

  /** The list order. */
  static orderingOf(t: EnCategoryRelation): SortField[] {
    return [t.POS.asc()];
  }
}
