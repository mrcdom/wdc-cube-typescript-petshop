/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of a category's relations with other categories (child table `category_relations`, owned by the
 * category: no repository of its own; read through the category's projection, written by `CategoryRepositoryImpl` in
 * cascade).
 */
import { CategoryRelation, type ChildRow } from 'petshop-backend-domain';
import { MemoryOrder, MemoryQueryBuilder, type MemoryQuery, type SortKey } from 'wdc-framework-memory';
import { MemoryScope } from '../base/memory_scope';
import { CategoryRepositoryImpl } from './category_repository_impl';

export class CategoryRelationMapping {
  static readonly QUERY: MemoryQuery<CategoryRelation, ChildRow> = new MemoryQueryBuilder<CategoryRelation, ChildRow>()
    .setBeanFactory(() => new CategoryRelation())
    .setTable(MemoryScope.source((db) => db.child('category_relations')))
    .setOrdering(() => CategoryRelationMapping.orderingOf())
    .addI32(
      'position',
      (b) => b.position,
      (b, v) => (b.position = v),
      (r) => r['pos'] as number,
    )
    .addEnm(
      'kind',
      (b) => b.kind,
      (b, v) => (b.kind = v),
      (r) => r['kind'] as NonNullable<CategoryRelation['kind']>,
      'is_a',
    )
    .lazy((qb) => {
      qb.addBeanField(
        'category',
        (b) => b.category,
        (b, v) => (b.category = v),
        CategoryRepositoryImpl.QUERY,
        { parent: (r) => r['categoryId'], child: (r) => r.id },
        (key) => key.addI64('id', (r) => r['categoryId'] as number),
      );
      qb.addBeanField(
        'target',
        (b) => b.target,
        (b, v) => (b.target = v),
        CategoryRepositoryImpl.QUERY,
        { parent: (r) => r['targetId'], child: (r) => r.id },
        (key) => key.addI64('id', (r) => r['targetId'] as number),
      );
    })
    .build();

  /** The list order. */
  static orderingOf(): SortKey<ChildRow>[] {
    return [MemoryOrder.asc((r) => r['pos'])];
  }
}
