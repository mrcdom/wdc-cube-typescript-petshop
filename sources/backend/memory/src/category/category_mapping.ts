/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * TEMPORARY: subject not converted yet. The read mapping of the categories, for the relations of the converted
 * subjects (`Product.category`, read by the stock): the categories' repository is still the generic one, and this
 * mapping moves into `CategoryRepositoryImpl` when the catalog subject converts (plan-repositories, phase 2).
 */
import { Category } from 'petshop-backend-domain';
import { MemoryOrder, MemoryQueryBuilder, type MemoryQuery, type SortKey } from 'wdc-framework-memory';
import { MemoryRepositoryBase } from '../base/memory_repository_base';
import { MemoryScope } from '../base/memory_scope';
import type { StoredRow } from '../tables';

type CategoryRow = StoredRow<'categories'>;

export class CategoryMapping {
  static readonly QUERY: MemoryQuery<Category, CategoryRow> = new MemoryQueryBuilder<Category, CategoryRow>()
    .setBeanFactory(() => new Category())
    .setTable(MemoryScope.source((db) => db.tables.categories))
    .setOrdering(() => CategoryMapping.orderingOf())
    .addI64(
      'id',
      (b) => b.id,
      (b, v) => (b.id = v),
      (r) => r.id,
    )
    .addStr(
      'name',
      (b) => b.name,
      (b, v) => (b.name = v),
      (r) => MemoryRepositoryBase.translated(r, 'name'),
    )
    .lazy((qb) => CategoryMapping.applyConditions(qb))
    .build();

  static orderingOf(): SortKey<CategoryRow>[] {
    return [MemoryOrder.asc((r) => r.id)];
  }

  // :: Conditions

  static applyConditions(qb: MemoryQueryBuilder<Category, CategoryRow>): void {
    qb.addCriterion('categoryId', (r) => r.id).addCriterion('parentId', (r) => r.parentId);
  }
}
