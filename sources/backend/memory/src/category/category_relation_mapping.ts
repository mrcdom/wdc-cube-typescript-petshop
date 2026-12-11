/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of a category's relations with other categories (child table `category_relations`, owned by the
 * category: no repository of its own; read through the category's projection, written by `CategoryRepositoryImpl` in
 * cascade).
 */
import { CATEGORY_RELATION_KINDS, CategoryRelation, type ChildRow } from 'petshop-backend-domain';
import { MemoryOrder, MemoryQueryBuilder, type MemoryQuery, type SortKey } from 'wdc-framework-memory';
import { CategoryRepositoryImpl } from './category_repository_impl';

export class CategoryRelationMapping {
  // prettier-ignore
  static readonly QUERY: MemoryQuery<CategoryRelation, ChildRow> = new MemoryQueryBuilder<CategoryRelation, ChildRow>()
    .setBeanFactory(() => new CategoryRelation())
    .setTable((ctx) => ctx.ambient.db.child('category_relations'))
    .setOrdering(() => CategoryRelationMapping.orderingOf())
    .addI32('position', (r) => r['pos'] as number)
    .addEnm('kind',     CATEGORY_RELATION_KINDS, (r) => r['kind'] as NonNullable<CategoryRelation['kind']>)
    .lazy((qb) => qb
      .addBeanField('category', CategoryRepositoryImpl.QUERY, { parent: (r) => r['categoryId'], child: (r) => r.id }, CategoryRepositoryImpl.QUERY.applyConditions, (k) => k.addI64('id', (r) => r['categoryId'] as number))
      .addBeanField('target',   CategoryRepositoryImpl.QUERY, { parent: (r) => r['targetId'], child: (r) => r.id },   CategoryRepositoryImpl.QUERY.applyConditions, (k) => k.addI64('id', (r) => r['targetId'] as number)))
    .build();

  /** The list order. */
  static orderingOf(): SortKey<ChildRow>[] {
    return [MemoryOrder.asc((r) => r['pos'])];
  }
}
