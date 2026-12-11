/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /categories` on the server: the categories with the product count (its own and its descendants'), cached
 * until the products or the categories change. One query: each category's own count is a field of the projection
 * (`Category.productCount`), summed here over the ancestors.
 */
import { CategoryQuery } from 'petshop-shared-api';
import { CategoryCriteria, fetchAll } from 'petshop-backend-domain';
import { ProjectionValues } from 'wdc-framework-domain';
import type { ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { categoryOf, categoryRecordProjection, memo } from '../shared-data';

/** Ids of the category and its ancestors (up to 10 levels), through the id → parent map. */
function ancestors(parents: Map<number, number | null>, categoryId: number): number[] {
  const ids: number[] = [];
  for (let c: number | null | undefined = categoryId; c != null && parents.has(c) && ids.length < 10; c = parents.get(c)) ids.push(c);
  return ids;
}

export class CategoryQueryResource extends CategoryQuery {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<CategoryQuery.Outcome> {
    const d = this.deps.repo;
    const categories = await memo(d, 'categories', [d.products, d.categories], async () => {
      const projection = { ...categoryRecordProjection(), productCount: ProjectionValues.INSTANCE.i32 };
      const all = await fetchAll(d.categories, new CategoryCriteria().withProjection(projection));
      const parents = new Map(all.map((c) => [c.id!, c.parent?.id ?? null]));
      const counts = new Map<number, number>();
      for (const c of all) for (const id of ancestors(parents, c.id!)) counts.set(id, (counts.get(id) ?? 0) + (c.productCount ?? 0));
      return all.map((c) => ({ ...categoryOf(c), productCount: counts.get(c.id!) ?? 0 }));
    });
    return this.outcome({ categories });
  }
}
